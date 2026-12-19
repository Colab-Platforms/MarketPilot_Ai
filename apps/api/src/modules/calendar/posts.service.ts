import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  ErrorCode,
  type CreatePost,
  type Post,
  type PostPlatform,
  type RejectPost,
  type SchedulePost,
  type UpdatePost,
  type WorkspaceRole,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { EntitlementService } from '@/modules/billing';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import { BrandProfileService } from '@/modules/brand';
import { postInclude, toPost, type PostRow } from './post.mapper';
import {
  approvedBy,
  assertCanApprove,
  assertCanEdit,
  assertChangeable,
  canApprove,
  formatFor,
  pendingApproval,
  type ApprovalState,
} from './post-rules';
import { toUtc } from './zoned-time';

export interface PostActor {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
}

// A post the system drafted. It always waits for a person, whoever it was drafted for.
export interface DraftOrigin {
  source: 'planner';
  sourceId: string;
}

type PostChange = Prisma.PostUncheckedUpdateManyInput;

const stale = () => new DomainError(ErrorCode.Conflict, 'Someone else changed this post. Reload and try again', 409);

function futureInstant(day: string, time: string, timeZone: string): Date {
  const at = toUtc(day, time, timeZone);
  if (at.getTime() > Date.now()) return at;
  throw new DomainError(ErrorCode.Validation, 'Pick a time that has not passed', 400, {
    fields: { time: 'This time has passed' },
  });
}

// Every change bumps `version`. An approval records the version it covered (docs/CALENDAR.md section 3).
@Injectable()
export class PostsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: BrandProfileService,
    private readonly entitlements: EntitlementService,
  ) {}

  async create(actor: PostActor, input: CreatePost, idempotencyKey: string, origin?: DraftOrigin): Promise<Post> {
    assertCanEdit(actor.role);
    const { workspaceId, userId } = actor;
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const existing = await tx.post.findUnique({
        where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey } },
        include: postInclude,
      });
      if (existing) return toPost(existing);

      const brandId = await this.profiles.brandIdOf(tx, workspaceId);
      const { timeZone } = await tx.brand.findUniqueOrThrow({ where: { id: brandId }, select: { timeZone: true } });
      const format = await this.formatOf(tx, brandId, input.assetIds);
      const scheduledAt = input.schedule ? futureInstant(input.schedule.day, input.schedule.time, timeZone) : null;
      const ownersChoice = !origin && scheduledAt && canApprove(actor.role);
      const approval = ownersChoice ? approvedBy(userId, 1, new Date()) : pendingApproval;

      const row = await tx.post.create({
        data: {
          workspaceId,
          brandId,
          createdByUserId: userId,
          idempotencyKey,
          format,
          title: input.title,
          caption: input.caption,
          hashtags: input.hashtags,
          linkUrl: input.linkUrl,
          firstComment: input.firstComment,
          scheduledAt,
          timeZone,
          ...approval,
          ...origin,
        },
      });
      await this.replaceMedia(tx, workspaceId, row.id, input.assetIds);
      await this.replaceTargets(tx, workspaceId, row.id, input.platforms, scheduledAt);
      await this.record(tx, actor, row.id, 1, 'created', { scheduledAt, approval: approval.approval });
      return toPost(await this.load(tx, row.id));
    });
  }

  // Changed content needs a new approval, unless the person changing it could have approved it.
  async update(actor: PostActor, id: string, input: UpdatePost): Promise<Post> {
    assertCanEdit(actor.role);
    return this.change(actor, id, input.version, 'edited', async (tx, post, version) => {
      const format = await this.formatOf(tx, post.brandId, input.assetIds);
      await this.replaceMedia(tx, actor.workspaceId, id, input.assetIds);
      await this.replaceTargets(tx, actor.workspaceId, id, input.platforms, post.scheduledAt);
      const keeps = post.approval === 'approved' && canApprove(actor.role);
      return {
        format,
        title: input.title,
        caption: input.caption,
        hashtags: input.hashtags,
        linkUrl: input.linkUrl,
        firstComment: input.firstComment,
        ...(keeps ? approvedBy(actor.userId, version, new Date()) : pendingApproval),
      };
    });
  }

  // Putting a post on the calendar counts as approval from an approver. Moving it keeps what was decided.
  async schedule(actor: PostActor, id: string, input: SchedulePost): Promise<Post> {
    assertCanEdit(actor.role);
    return this.change(actor, id, input.version, 'scheduled', async (tx, post, version) => {
      if (!post.scheduledAt) await this.entitlements.assertCanSchedule(tx, actor.workspaceId);
      const scheduledAt = futureInstant(input.day, input.time, post.timeZone);
      await this.resetTargets(tx, id, scheduledAt);
      let approval: Partial<ApprovalState> = {};
      if (post.approval === 'approved') approval = { approvedVersion: version };
      else if (!post.scheduledAt && canApprove(actor.role)) approval = approvedBy(actor.userId, version, new Date());
      return { scheduledAt, ...approval };
    });
  }

  async unschedule(actor: PostActor, id: string, version: number): Promise<Post> {
    assertCanEdit(actor.role);
    return this.change(actor, id, version, 'unscheduled', async (tx) => {
      await this.resetTargets(tx, id, null);
      return { scheduledAt: null, ...pendingApproval };
    });
  }

  async approve(actor: PostActor, id: string, version: number): Promise<Post> {
    assertCanApprove(actor.role);
    return this.change(actor, id, version, 'approved', async (_tx, post, next) => {
      if (!post.scheduledAt || post.scheduledAt.getTime() <= Date.now()) {
        throw new DomainError(ErrorCode.Conflict, 'Pick a new time before approving this post', 409);
      }
      return approvedBy(actor.userId, next, new Date());
    });
  }

  async reject(actor: PostActor, id: string, input: RejectPost): Promise<Post> {
    assertCanApprove(actor.role);
    return this.change(actor, id, input.version, 'rejected', async () => ({
      ...pendingApproval,
      approval: 'rejected' as const,
      rejectionNote: input.note || null,
    }));
  }

  async remove(actor: PostActor, id: string): Promise<void> {
    assertCanEdit(actor.role);
    await this.prisma.withTenant(actor.workspaceId, async (tx) => {
      const post = await this.load(tx, id);
      assertChangeable(post.targets);
      await tx.post.update({ where: { id }, data: { deletedAt: new Date() } });
      await this.resetTargets(tx, id, null);
      await this.record(tx, actor, id, post.version, 'removed');
    });
  }

  private change(
    actor: PostActor,
    id: string,
    version: number,
    event: string,
    apply: (tx: TenantTx, post: PostRow, nextVersion: number) => Promise<PostChange>,
  ): Promise<Post> {
    return this.prisma.withTenant(actor.workspaceId, async (tx) => {
      const post = await this.load(tx, id);
      if (post.version !== version) throw stale();
      assertChangeable(post.targets);
      const next = version + 1;
      const data = await apply(tx, post, next);
      // The version check inside the write stops two edits that loaded the same version.
      const { count } = await tx.post.updateMany({ where: { id, version }, data: { ...data, version: next } });
      if (count === 0) throw stale();
      await this.record(tx, actor, id, next, event, data);
      return toPost(await this.load(tx, id));
    });
  }

  private async load(tx: TenantTx, id: string): Promise<PostRow> {
    const row = await tx.post.findFirst({ where: { id, deletedAt: null }, include: postInclude });
    if (!row) throw new DomainError(ErrorCode.NotFound, 'That post was not found', 404);
    return row;
  }

  private async formatOf(tx: TenantTx, brandId: string, assetIds: string[]) {
    const assets = await tx.asset.findMany({
      where: { id: { in: assetIds }, brandId, deletedAt: null },
      select: { id: true, kind: true },
    });
    if (assets.length !== assetIds.length) {
      throw new DomainError(ErrorCode.Validation, 'A file in this post is not in your library', 400, {
        fields: { assetIds: 'Pick files from your library' },
      });
    }
    return formatFor(assets.map((asset) => asset.kind));
  }

  private async replaceMedia(tx: TenantTx, workspaceId: string, postId: string, assetIds: string[]): Promise<void> {
    await tx.postMedia.deleteMany({ where: { postId } });
    await tx.postMedia.createMany({
      data: assetIds.map((assetId, position) => ({ workspaceId, postId, assetId, position })),
    });
  }

  private async replaceTargets(
    tx: TenantTx,
    workspaceId: string,
    postId: string,
    platforms: PostPlatform[],
    dueAt: Date | null,
  ): Promise<void> {
    await tx.postTarget.deleteMany({ where: { postId } });
    await tx.postTarget.createMany({
      data: platforms.map((platform) => ({ workspaceId, postId, platform, dueAt })),
    });
  }

  private async resetTargets(tx: TenantTx, postId: string, dueAt: Date | null): Promise<void> {
    await tx.postTarget.updateMany({
      where: { postId },
      data: { status: 'waiting', dueAt, attempts: 0, leaseUntil: null, errorCode: null, errorMessage: null },
    });
  }

  private async record(
    tx: TenantTx,
    actor: PostActor,
    postId: string,
    version: number,
    type: string,
    detail: object = {},
  ): Promise<void> {
    await tx.postEvent.create({
      data: {
        workspaceId: actor.workspaceId,
        postId,
        actorUserId: actor.userId,
        type,
        version,
        detail: JSON.parse(JSON.stringify(detail)) as Prisma.InputJsonValue,
      },
    });
  }
}
