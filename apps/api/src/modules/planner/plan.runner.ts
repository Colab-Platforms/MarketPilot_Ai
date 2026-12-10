import { Injectable, Logger } from '@nestjs/common';
import type { PostPlan, PostPlanItem } from '@prisma/client';
import {
  createImageGenerationSchema,
  createPostSchema,
  ErrorCode,
  PLAN_DAYS,
  PLAN_POSTS_PER_WEEK,
  type PostPlatform,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { CalendarReadService, CaptionService, PostsService, type PostActor } from '@/modules/calendar';
import { IdeasService, ImageGenerationService, PLANNED_KEY_PREFIX, type PlanIdea } from '@/modules/studio';
import { addDays, PLAN_TIME, planSlots } from './plan-slots';

// A healthy week of three pictures takes a few minutes. Past this, something is stuck.
const GIVE_UP_AFTER_MS = 30 * 60_000;
const NO_IDEAS = 'Today’s ideas are all used. Plan again tomorrow';
const NO_ROOM = 'The next 7 days already have posts';
const NO_ACCESS = 'The person who asked for this plan can no longer create posts';
const SLOW = 'Making the drafts took too long. Try again';
const GENERIC = 'We could not make this draft';

type PlanRow = PostPlan & { items: PostPlanItem[] };

// A short week without a reason looks like a fault.
function shortfall(planned: number, unusedIdeas: number): string | null {
  if (planned >= PLAN_POSTS_PER_WEEK) return null;
  const why =
    unusedIdeas < PLAN_POSTS_PER_WEEK
      ? `only ${unusedIdeas} of today’s ideas had not been used yet. New ideas arrive tomorrow`
      : 'the other days already have posts';
  return `Planned ${planned} of ${PLAN_POSTS_PER_WEEK}: ${why}`;
}

// Moves one plan one step: ideas → images → captions → drafts waiting for approval
// (docs/AUTO_PLANNER.md). Every step is safe to repeat: images and posts carry the item's key.
@Injectable()
export class PlanRunner {
  private readonly logger = new Logger(PlanRunner.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ideas: IdeasService,
    private readonly images: ImageGenerationService,
    private readonly captions: CaptionService,
    private readonly posts: PostsService,
    private readonly calendar: CalendarReadService,
  ) {}

  async advance(planId: string, workspaceId: string): Promise<void> {
    let plan = await this.load(planId, workspaceId);
    const actor = await this.actorOf(plan);
    if (!actor) return this.finish(plan, NO_ACCESS);
    if (Date.now() - plan.createdAt.getTime() > GIVE_UP_AFTER_MS) return this.finish(plan, SLOW);

    if (plan.items.length === 0) {
      await this.choose(plan);
      plan = await this.load(planId, workspaceId);
      if (plan.items.length === 0) return;
    }
    const making = plan.items.filter((i) => i.status === 'making');
    // Started one after another so each counts toward the daily limit before the next is checked.
    // The pictures themselves are then made at the same time.
    for (const item of plan.items.filter((i) => i.status === 'waiting')) {
      await this.attempt(item, () => this.draw(actor, item));
    }
    await Promise.all(making.map((item) => this.attempt(item, () => this.draft(actor, plan, item))));

    const after = await this.load(planId, workspaceId);
    if (after.items.every((i) => i.status === 'done' || i.status === 'failed')) await this.finish(after);
  }

  private load(planId: string, workspaceId: string): Promise<PlanRow> {
    return this.prisma.withTenant(workspaceId, (tx) =>
      tx.postPlan.findUniqueOrThrow({ where: { id: planId }, include: { items: { orderBy: { position: 'asc' } } } }),
    );
  }

  // One draft failing must not stop the others.
  private async attempt(item: PostPlanItem, step: () => Promise<void>): Promise<void> {
    try {
      await step();
    } catch (error) {
      // Over a limit: leave the item for a later tick, until the plan gives up.
      if (error instanceof DomainError && error.code === ErrorCode.RateLimited) return;
      this.logger.warn(`Plan item ${item.id} failed (${error instanceof Error ? error.message : 'unknown'})`);
      await this.update(item, { status: 'failed', message: error instanceof DomainError ? error.message : GENERIC });
    }
  }

  private async choose(plan: PlanRow): Promise<void> {
    const { workspaceId } = plan;
    const { available, batch } = await this.ideas.today({ workspaceId }, 'post');
    if (!available) return this.finish(plan, 'Ideas are not set up on this server');
    if (batch?.status === 'failed') return this.finish(plan, batch.message ?? NO_IDEAS);
    if (batch?.status !== 'ready') return;

    const ideas = await this.ideas.unusedPostIdeas(workspaceId);
    if (ideas.length === 0) return this.finish(plan, NO_IDEAS);
    const today = batch.day;
    const { posts } = await this.calendar.range(workspaceId, { from: today, to: addDays(today, PLAN_DAYS) });
    const takenDays = new Set(posts.flatMap((p) => (p.day && p.approval !== 'rejected' ? [p.day] : [])));
    const slots = planSlots({ today, takenDays, ideas, count: PLAN_POSTS_PER_WEEK });
    if (slots.length === 0) return this.finish(plan, NO_ROOM);

    const message = shortfall(slots.length, ideas.length);
    if (message) {
      await this.prisma.withTenant(workspaceId, (tx) => tx.postPlan.update({ where: { id: plan.id }, data: { message } }));
    }
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.postPlanItem.createMany({
        data: slots.map((slot, position) => ({
          workspaceId,
          planId: plan.id,
          position,
          day: slot.day,
          time: PLAN_TIME,
          ideaId: slot.idea.id,
        })),
        skipDuplicates: true,
      }),
    );
  }

  private async draw(actor: PostActor, item: PostPlanItem): Promise<void> {
    const idea = await this.ideaOf(actor.workspaceId, item);
    const { brief, format, productId, headline, design } = idea.prefill;
    const input = createImageGenerationSchema.parse({
      brief: brief.length >= 10 ? brief : `${idea.title}. ${idea.hook}`,
      format,
      productId,
      headline,
      design,
      variants: 1,
    });
    const generation = await this.images.create(actor, input, `${PLANNED_KEY_PREFIX}${item.id}`);
    await this.update(item, { status: 'making', generationId: generation.id });
    await this.ideas.markDrafted(actor.workspaceId, idea.id, generation.id);
  }

  private async draft(actor: PostActor, plan: PlanRow, item: PostPlanItem): Promise<void> {
    const generation = await this.images.get(actor, item.generationId!);
    if (generation.status === 'queued' || generation.status === 'running') return;
    const assetId = generation.images[0]?.assetId;
    if (!assetId) return this.update(item, { status: 'failed', message: generation.message ?? GENERIC });

    const idea = await this.ideaOf(actor.workspaceId, item);
    const platforms = await this.platformsOf(plan);
    const { caption, hashtags } = await this.captionFor(actor, idea, assetId, platforms);
    const post = await this.posts.create(
      actor,
      createPostSchema.parse({
        assetIds: [assetId],
        platforms,
        title: idea.title.slice(0, 120),
        caption,
        hashtags,
        schedule: { day: await this.stillAhead(plan, item.day), time: item.time },
      }),
      `plan:${item.id}`,
      { source: 'planner', sourceId: plan.id },
    );
    await this.update(item, { status: 'done', postId: post.id });
  }

  // A draft without a written caption is still worth showing: the owner approves or edits it.
  private async captionFor(actor: PostActor, idea: PlanIdea, assetId: string, platforms: PostPlatform[]) {
    try {
      const note = `${idea.title}. ${idea.hook} ${idea.reason}`.slice(0, 500);
      const { options } = await this.captions.suggest(actor, { assetIds: [assetId], platforms, note });
      if (options[0]) return options[0];
    } catch (error) {
      this.logger.warn(`Caption for a planned post failed (${error instanceof Error ? error.message : 'unknown'})`);
    }
    return { caption: idea.hook, hashtags: [] };
  }

  private async ideaOf(workspaceId: string, item: PostPlanItem): Promise<PlanIdea> {
    const idea = await this.ideas.postIdea(workspaceId, item.ideaId);
    if (!idea) throw new DomainError(ErrorCode.NotFound, 'This idea no longer exists', 404);
    return idea;
  }

  private async platformsOf(plan: PlanRow): Promise<PostPlatform[]> {
    const connected = await this.prisma.withTenant(plan.workspaceId, (tx) =>
      tx.socialConnection.findMany({
        where: { brandId: plan.brandId, status: 'connected' },
        select: { platform: true },
        distinct: ['platform'],
      }),
    );
    return connected.length ? connected.map((c) => c.platform) : ['instagram'];
  }

  // A plan delayed past a slot's day moves that post to tomorrow instead of failing.
  private async stillAhead(plan: PlanRow, day: string): Promise<string> {
    const { today } = await this.calendar.range(plan.workspaceId, { from: day, to: day });
    return day > today ? day : addDays(today, 1);
  }

  // The role is read at every step, so someone removed from the workspace stops spending.
  private async actorOf(plan: PlanRow): Promise<PostActor | null> {
    const { workspaceId, requestedByUserId: userId } = plan;
    const member = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.membership.findFirst({ where: { workspaceId, userId }, select: { role: true } }),
    );
    return member ? { workspaceId, userId, role: member.role } : null;
  }

  private async update(item: PostPlanItem, data: Partial<PostPlanItem>): Promise<void> {
    await this.prisma.withTenant(item.workspaceId, (tx) => tx.postPlanItem.update({ where: { id: item.id }, data }));
  }

  private async finish(plan: PlanRow, problem?: string): Promise<void> {
    const drafted = plan.items.filter((i) => i.status === 'done').length;
    const failed = plan.items.find((i) => i.status === 'failed')?.message;
    await this.prisma.withTenant(plan.workspaceId, (tx) =>
      tx.postPlan.update({
        where: { id: plan.id },
        data: {
          status: drafted > 0 ? 'ready' : 'failed',
          message: problem ?? failed ?? plan.message,
          leaseUntil: null,
          finishedAt: new Date(),
        },
      }),
    );
  }
}
