import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  ErrorCode,
  PLAN_POSTS_PER_WEEK,
  planSettingsSchema,
  planWeekDays,
  type CreatePlan,
  type Planner,
  type PlanPeriod,
  type PlanProgress,
  type PlanReview,
  type PlanRunStatus,
  type UpdatePlanItem,
  type WorkspaceRole,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import { AiService } from '@/modules/ai';
import { BrandProfileService } from '@/modules/brand';
import { canApprove, toLocal } from '@/modules/calendar';
import type { AuthPrincipal } from '@/modules/identity';
import { GENERATE_ROLES, IdeasService, ImageGenerationService } from '@/modules/studio';
import { planCalendar } from './engine/plan-calendar';
import { assertPlatforms, assertProducts } from './plan-guards';
import { toReview, type ReviewSource } from './plan-review.mapper';
import { PlanFormatRegistry } from './plan-format.registry';
import { currentSlotOf, ideaProgressOf } from './plan-progress';
import { PlanScanner } from './plan.scanner';

// Planning spends money and fills the approval queue, so it takes someone who can do both.
const canManage = (role: WorkspaceRole): boolean => GENERATE_ROLES.includes(role) && canApprove(role);

// A plan that is still open: being prepared, under review, or being drafted.
const OPEN = ['building', 'review', 'queued', 'running'] as const;
const RUN_STATUSES: readonly PlanRunStatus[] = ['queued', 'running', 'ready', 'failed'];
const isRunStatus = (status: string): status is PlanRunStatus => (RUN_STATUSES as readonly string[]).includes(status);

const stale = () => new DomainError(ErrorCode.Conflict, 'Someone else changed this plan. Reload and try again', 409);
const notFound = () => new DomainError(ErrorCode.NotFound, 'That plan was not found', 404);

@Injectable()
export class PlannerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly images: ImageGenerationService,
    private readonly profiles: BrandProfileService,
    private readonly scanner: PlanScanner,
    private readonly formats: PlanFormatRegistry,
    private readonly ideas: IdeasService,
  ) {}

  // Reads the planner for the screen. While a plan's ideas are being written, its progress is counted
  // from the days whose ideas are ready; the count is taken outside the tenant transaction.
  async read(principal: AuthPrincipal): Promise<Planner> {
    const { planner, building } = await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, principal.workspaceId);
      const brand = await tx.brand.findUniqueOrThrow({ where: { id: brandId }, select: { timeZone: true } });
      const [setting, latest, open, waiting] = await Promise.all([
        tx.plannerSetting.findUnique({ where: { brandId } }),
        tx.postPlan.findFirst({
          where: { brandId, status: { in: ['queued', 'running', 'ready', 'failed'] } },
          orderBy: { createdAt: 'desc' },
          include: { items: { orderBy: { position: 'asc' } } },
        }),
        tx.postPlan.findFirst({
          where: { brandId, status: { in: ['building', 'review'] } },
          orderBy: { createdAt: 'desc' },
          include: { items: { orderBy: { position: 'asc' } } },
        }),
        this.waiting(tx, brandId),
      ]);
      const planner: Planner = {
        available: this.ai.available && this.images.available,
        enabled: setting?.enabled ?? false,
        today: toLocal(new Date(), brand.timeZone).day,
        canManage: canManage(principal.role),
        waiting,
        run: latest && isRunStatus(latest.status)
          ? {
              id: latest.id,
              status: latest.status,
              total: latest.items.filter((i) => i.status !== 'removed').length,
              drafted: latest.items.filter((i) => i.status === 'done').length,
              failed: latest.items.filter((i) => i.status === 'failed').length,
              from: latest.fromDay,
              current: currentSlotOf(latest.items.filter((i) => i.status !== 'removed')),
              message: latest.message,
            }
          : null,
        review: open ? await this.reviewOf(tx, open) : null,
      };
      return { planner, building: open?.status === 'building' ? open : null };
    });
    if (building && planner.review) {
      planner.review = { ...planner.review, progress: await this.ideaProgress(principal.workspaceId, building) };
    }
    return planner;
  }

  // Counts the posts of a plan being prepared whose day already has its ideas. A plan from before
  // configured planning has no slots to count, so it reports no progress.
  private async ideaProgress(
    workspaceId: string,
    plan: { config: Prisma.JsonValue; period: string | null; fromDay: string | null },
  ): Promise<PlanProgress | null> {
    const settings = planSettingsSchema.safeParse(plan.config);
    if (!settings.success || plan.period === null || plan.fromDay === null) return null;
    const { slots } = planCalendar({ ...settings.data, period: plan.period as PlanPeriod, from: plan.fromDay });
    const readyDays = await this.ideas.readyDays(workspaceId, [...new Set(slots.map((slot) => slot.day))], settings.data.productIds);
    return ideaProgressOf(slots, readyDays);
  }

  // "Plan my week" with no settings: the original automatic weekly plan. Kept for the weekly
  // auto-planner; the popup uses createPlan.
  async planWeek(principal: AuthPrincipal): Promise<Planner> {
    this.assertCanManage(principal);
    this.assertAvailable();
    const { workspaceId, userId } = principal;
    await this.prisma.withTenant(workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, workspaceId);
      await this.save(tx, brandId, principal, true);
      if (await tx.postPlan.count({ where: { brandId, status: { in: [...OPEN] } } })) return;
      if ((await this.waiting(tx, brandId)) >= PLAN_POSTS_PER_WEEK) {
        throw new DomainError(ErrorCode.Conflict, 'Approve or reject the drafts that are waiting first', 409);
      }
      await tx.postPlan.createMany({
        data: [{ workspaceId, brandId, requestedByUserId: userId }],
        skipDuplicates: true,
      });
    });
    this.scanner.wake();
    return this.read(principal);
  }

  async setEnabled(principal: AuthPrincipal, enabled: boolean): Promise<Planner> {
    this.assertCanManage(principal);
    await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      await this.save(tx, await this.profiles.brandIdOf(tx, principal.workspaceId), principal, enabled);
    });
    return this.read(principal);
  }

  // Creates a plan from the owner's settings and starts gathering its ideas. Repeating the same
  // request with the same key returns the plan it made the first time.
  async createPlan(principal: AuthPrincipal, input: CreatePlan, idempotencyKey: string): Promise<Planner> {
    this.assertCanManage(principal);
    this.assertAvailable();
    this.formats.assertAvailable(input.format);
    const { workspaceId, userId } = principal;
    try {
      await this.prisma.withTenant(workspaceId, async (tx) => {
        if (await this.findByKey(tx, workspaceId, idempotencyKey)) return;
        const brandId = await this.profiles.brandIdOf(tx, workspaceId);
        const { timeZone } = await tx.brand.findUniqueOrThrow({ where: { id: brandId }, select: { timeZone: true } });
        // The brand's own today and wall clock decide the start and which posting times have passed.
        const now = toLocal(new Date(), timeZone);
        const from = input.startDay ?? now.day;
        if (from < now.day) {
          throw new DomainError(ErrorCode.Validation, 'Pick today or a later day', 400, { fields: { startDay: 'Pick today or a later day' } });
        }
        const settings = planSettingsSchema.parse({
          format: input.format,
          period: input.period,
          postsPerDay: input.postsPerDay,
          postingDates: input.postingDates,
          times: input.times,
          productIds: input.productIds,
          platforms: input.platforms,
        });
        // Only days inside the seven-day week can be posted on; the calendar never moves one outside it.
        const week = new Set(planWeekDays(from));
        if (settings.postingDates?.some((day) => !week.has(day))) {
          throw new DomainError(ErrorCode.Validation, 'Pick days inside the plan’s seven days', 400, {
            fields: { postingDates: 'Pick days inside the plan’s seven days' },
          });
        }
        await assertProducts(tx, brandId, settings.productIds);
        await assertPlatforms(tx, brandId, settings.platforms);
        if (await tx.postPlan.count({ where: { brandId, status: { in: [...OPEN] } } })) {
          throw new DomainError(ErrorCode.Conflict, 'A plan is already open. Review or cancel it first', 409);
        }
        const { to, slots } = planCalendar({ ...settings, from, notBefore: now });
        if (slots.length === 0) {
          throw new DomainError(ErrorCode.Validation, 'No posting time is left in this period. Pick a later start day or later times', 400, {
            fields: { startDay: 'No posting time is left in this period' },
          });
        }
        await tx.postPlan.create({
          data: {
            workspaceId,
            brandId,
            requestedByUserId: userId,
            status: 'building',
            config: settings,
            idempotencyKey,
            period: settings.period,
            fromDay: from,
            toDay: to,
          },
        });
      });
    } catch (error) {
      // Two identical requests raced; the one that won is the answer for both.
      if (!isUniqueViolation(error)) throw error;
      const won = await this.prisma.withTenant(workspaceId, (tx) => this.findByKey(tx, workspaceId, idempotencyKey));
      if (!won) throw new DomainError(ErrorCode.Conflict, 'A plan is already open. Review or cancel it first', 409);
    }
    this.scanner.wake();
    return this.read(principal);
  }

  // Edits one item of a plan under review: its day, its time, or whether it is dropped.
  async updateItem(principal: AuthPrincipal, planId: string, itemId: string, input: UpdatePlanItem): Promise<Planner> {
    this.assertCanManage(principal);
    await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      const plan = await this.loadPlan(tx, principal.workspaceId, planId);
      if (plan.status !== 'review') throw new DomainError(ErrorCode.Conflict, 'This plan is not open for changes', 409);
      if (plan.version !== input.version) throw stale();
      const item = plan.items.find((i) => i.id === itemId);
      if (!item) throw notFound();

      const data: Prisma.PostPlanItemUncheckedUpdateInput = {};
      if (input.removed !== undefined) data.status = input.removed ? 'removed' : item.status === 'removed' ? 'proposed' : item.status;
      if (input.day !== undefined || input.time !== undefined) {
        const day = input.day ?? item.day;
        const time = input.time ?? item.time;
        if (day < plan.fromDay! || day > plan.toDay!) {
          throw new DomainError(ErrorCode.Validation, 'Pick a day inside this plan', 400, { fields: { day: 'Outside this plan’s days' } });
        }
        const clash = plan.items.some((o) => o.id !== item.id && o.status !== 'removed' && o.day === day && o.time === time);
        if (clash) throw new DomainError(ErrorCode.Conflict, 'Another planned post is already at that time', 409);
        data.day = day;
        data.time = time;
      }
      const { count } = await tx.postPlan.updateMany({
        where: { id: plan.id, version: plan.version, status: 'review' },
        data: { version: { increment: 1 } },
      });
      if (count === 0) throw stale();
      await tx.postPlanItem.update({ where: { id: item.id }, data });
    });
    return this.read(principal);
  }

  // The owner approves the reviewed plan: its drafts are queued and made in the background.
  async confirmPlan(principal: AuthPrincipal, planId: string, version: number): Promise<Planner> {
    this.assertCanManage(principal);
    this.assertAvailable();
    await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      const plan = await this.loadPlan(tx, principal.workspaceId, planId);
      if (plan.status !== 'review') {
        // Confirming twice is harmless: the second call sees the plan already confirmed.
        if (plan.confirmedAt) return;
        throw new DomainError(ErrorCode.Conflict, 'This plan is not waiting for confirmation', 409);
      }
      if (plan.version !== version) throw stale();
      if (!plan.items.some((i) => i.status !== 'removed')) {
        throw new DomainError(ErrorCode.Conflict, 'Keep at least one post in the plan', 409);
      }
      const settings = planSettingsSchema.parse(plan.config);
      await assertPlatforms(tx, plan.brandId, settings.platforms);
      const { count } = await tx.postPlan.updateMany({
        where: { id: plan.id, version, status: 'review' },
        data: { status: 'queued', version: { increment: 1 }, confirmedAt: new Date() },
      });
      if (count === 0) throw stale();
      await tx.postPlanItem.updateMany({ where: { planId: plan.id, status: 'proposed' }, data: { status: 'waiting' } });
    });
    this.scanner.wake();
    return this.read(principal);
  }

  // Drops a plan that has not been confirmed. Its ideas stay unused, so a new plan can use them.
  async cancelPlan(principal: AuthPrincipal, planId: string, version: number): Promise<Planner> {
    this.assertCanManage(principal);
    await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      const plan = await this.loadPlan(tx, principal.workspaceId, planId);
      if (plan.status !== 'building' && plan.status !== 'review') {
        throw new DomainError(ErrorCode.Conflict, 'Only a plan that is not confirmed yet can be cancelled', 409);
      }
      if (plan.version !== version) throw stale();
      const { count } = await tx.postPlan.updateMany({
        where: { id: plan.id, version, status: { in: ['building', 'review'] } },
        data: { status: 'cancelled', leaseUntil: null, finishedAt: new Date() },
      });
      if (count === 0) throw stale();
    });
    return this.read(principal);
  }

  private async save(tx: TenantTx, brandId: string, principal: AuthPrincipal, enabled: boolean): Promise<void> {
    const data = { enabled, enabledByUserId: principal.userId };
    await tx.plannerSetting.upsert({
      where: { brandId },
      create: { brandId, workspaceId: principal.workspaceId, ...data },
      update: data,
    });
  }

  private waiting(tx: TenantTx, brandId: string): Promise<number> {
    return tx.post.count({
      where: { brandId, source: 'planner', approval: 'pending', deletedAt: null, scheduledAt: { gt: new Date() } },
    });
  }

  private findByKey(tx: TenantTx, workspaceId: string, idempotencyKey: string) {
    return tx.postPlan.findUnique({
      where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey } },
      select: { id: true },
    });
  }

  private async loadPlan(tx: TenantTx, workspaceId: string, planId: string) {
    const plan = await tx.postPlan.findFirst({
      where: { id: planId, workspaceId },
      include: { items: { orderBy: { position: 'asc' } } },
    });
    if (!plan) throw notFound();
    return plan;
  }

  // Each item shows the idea's title and hook, read from the ideas it was made from.
  private async reviewOf(tx: TenantTx, plan: ReviewSource): Promise<PlanReview> {
    const ideas = await tx.dailyIdea.findMany({
      where: { id: { in: plan.items.map((i) => i.ideaId) } },
      select: { id: true, title: true, hook: true, productName: true },
    });
    return toReview(plan, ideas);
  }

  private assertCanManage(principal: AuthPrincipal): void {
    if (!canManage(principal.role)) {
      throw new DomainError(ErrorCode.Forbidden, 'Only an owner, admin or manager can plan posts', 403);
    }
  }

  private assertAvailable(): void {
    if (!this.ai.available || !this.images.available) {
      throw new DomainError(ErrorCode.Conflict, 'Planning is not set up on this server', 409);
    }
  }
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';
}
