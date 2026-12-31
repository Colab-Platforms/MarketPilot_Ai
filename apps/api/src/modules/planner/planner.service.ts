import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  ErrorCode,
  PLAN_POSTS_PER_WEEK,
  planSettingsSchema,
  postProductModeOf,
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
import { claimIdea, GENERATE_ROLES, IdeasService, ImageGenerationService, planScopeOf, releaseClaims, scopeOf } from '@/modules/studio';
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
    plan: { id: string; config: Prisma.JsonValue; period: string | null; fromDay: string | null },
  ): Promise<PlanProgress | null> {
    const settings = planSettingsSchema.safeParse(plan.config);
    if (!settings.success || plan.period === null || plan.fromDay === null) return null;
    const { slots } = planCalendar({ ...settings.data, period: plan.period as PlanPeriod, from: plan.fromDay });
    const scope = postProductModeOf(settings.data) !== 'legacy' ? planScopeOf(plan.id) : scopeOf(settings.data.productIds);
    const readyDays = await this.ideas.readyDays(workspaceId, [...new Set(slots.map((slot) => slot.day))], scope);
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
    // AI mode picks the products itself from the brand's catalogue, so no product list is sent with it.
    if (input.productMode === 'ai' && input.productIds.length > 0) {
      throw new DomainError(ErrorCode.Validation, 'AI chooses the products, so leave the product list empty', 400, {
        fields: { productIds: 'AI chooses the products, so leave the product list empty' },
      });
    }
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
          // Manual mode: the plan's products are the ones its posts use. AI mode: AI picks from the brand's products.
          productIds: input.productMode === 'manual' ? productsOf(input.assignments ?? []) : [],
          productMode: input.productMode,
          assignments: input.assignments,
          dayTimes: input.dayTimes,
          platforms: input.platforms,
        });
        // Only days inside the seven-day week can be posted on; the calendar never moves one outside it.
        const week = new Set(planWeekDays(from));
        const chosen = new Set(settings.postingDates ?? []);
        if (settings.dayTimes?.some((entry) => !week.has(entry.day) || !chosen.has(entry.day))) {
          throw new DomainError(ErrorCode.Validation, 'Pick times for days inside the plan’s posting days', 400, {
            fields: { dayTimes: 'Pick times for days inside the plan’s posting days' },
          });
        }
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
        if (settings.productMode === 'manual') {
          // Every post needs a product or an explicit "none", and only posts of this plan can have one.
          const planned = new Set(slots.map((slot) => `${slot.day} ${slot.time}`));
          const assigned = new Set((settings.assignments ?? []).map((assignment) => `${assignment.day} ${assignment.time}`));
          const covered = assigned.size === planned.size && [...planned].every((post) => assigned.has(post));
          if (!covered) {
            throw new DomainError(ErrorCode.Validation, 'Choose a product, or none, for every post', 400, {
              fields: { assignments: 'Choose a product, or none, for every post' },
            });
          }
        }
        if (settings.assignments) {
          const planned = new Set(slots.map((slot) => `${slot.day} ${slot.time}`));
          if (settings.assignments.some((assignment) => !planned.has(`${assignment.day} ${assignment.time}`))) {
            throw new DomainError(ErrorCode.Validation, 'A product is set for a post that is not in this plan', 400, {
              fields: { assignments: 'A product is set for a post that is not in this plan' },
            });
          }
        }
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
    if (input.regenerate) return this.regenerateItem(principal, planId, itemId, input.version);
    this.assertCanManage(principal);
    await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      const plan = await this.loadPlan(tx, principal.workspaceId, planId);
      if (plan.status !== 'review') throw new DomainError(ErrorCode.Conflict, 'This plan is not open for changes', 409);
      if (plan.version !== input.version) throw stale();
      const item = plan.items.find((i) => i.id === itemId);
      if (!item) throw notFound();

      const data: Prisma.PostPlanItemUncheckedUpdateInput = {};
      if (input.removed !== undefined) data.status = input.removed ? 'removed' : item.status === 'removed' ? 'proposed' : item.status;
      // A removed post gives its reused idea back; restoring it takes that idea again, if it is still free.
      if (input.removed === true && item.status !== 'removed' && item.ideaId) {
        await releaseClaims(tx, plan.id, [item.ideaId]);
      }
      if (input.removed === false && item.status === 'removed' && item.ideaId) {
        if (!(await claimIdea(tx, plan.id, item.ideaId))) {
          throw new DomainError(ErrorCode.Conflict, 'This idea was taken by another plan. Make the post’s idea again', 409);
        }
      }
      // Only the post's product changes; its day, time and platforms stay as they are.
      if (input.productId !== undefined && input.productId !== item.productId) {
        await assertProducts(tx, plan.brandId, input.productId ? [input.productId] : []);
        data.productId = input.productId;
      }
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
  // Makes one post's idea again for the product it has now. The new idea is stored only if the plan is still at
  // the version the screen showed; otherwise nothing is written and the previous idea stays.
  private async regenerateItem(principal: AuthPrincipal, planId: string, itemId: string, version: number): Promise<Planner> {
    this.assertCanManage(principal);
    this.assertAvailable();
    const { plan, item } = await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      const plan = await this.loadPlan(tx, principal.workspaceId, planId);
      if (plan.status !== 'review') throw new DomainError(ErrorCode.Conflict, 'This plan is not open for changes', 409);
      if (plan.version !== version) throw stale();
      const item = plan.items.find((i) => i.id === itemId);
      if (!item || item.status === 'removed') throw notFound();
      return { plan, item };
    });
    const fresh = await this.ideas.regeneratePostIdea(principal.workspaceId, plan.id, item.day, {
      position: item.position,
      productId: item.productId,
    });
    await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      const { count } = await tx.postPlan.updateMany({
        where: { id: plan.id, version, status: 'review' },
        data: { version: { increment: 1 } },
      });
      if (count === 0) throw stale();
      const created = await tx.dailyIdea.create({ data: fresh });
      await tx.postPlanItem.update({ where: { id: item.id }, data: { ideaId: created.id, message: null } });
      // A reused idea is given back to the pool, not dismissed; a generated one is dismissed as before.
      if (item.ideaId && (await releaseClaims(tx, plan.id, [item.ideaId])) === 0) {
        await tx.dailyIdea.updateMany({ where: { id: item.ideaId }, data: { status: 'dismissed' } });
      }
    });
    return this.read(principal);
  }

  // A post whose product was changed keeps the idea made for the old product until that idea is made again.
  private async hasStaleIdea(tx: TenantTx, items: { status: string; productId: string | null; ideaId: string }[]): Promise<boolean> {
    const active = items.filter((item) => item.status !== 'removed' && item.ideaId);
    if (active.length === 0) return false;
    const ideas = await tx.dailyIdea.findMany({ where: { id: { in: active.map((item) => item.ideaId) } }, select: { id: true, productId: true } });
    const productOf = new Map(ideas.map((idea) => [idea.id, idea.productId ?? null]));
    return active.some((item) => (productOf.get(item.ideaId) ?? null) !== (item.productId ?? null));
  }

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
      if (await this.hasStaleIdea(tx, plan.items)) {
        throw new DomainError(ErrorCode.Conflict, 'Make the ideas again for the posts whose product changed, then confirm', 409);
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
      // The ideas this plan reserved go back to the pool; nothing else of theirs changes.
      await releaseClaims(tx, plan.id);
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
      select: { id: true, title: true, hook: true, productId: true, prefill: true },
    });
    const productIds = [...new Set(plan.items.flatMap((item) => (item.productId ? [item.productId] : [])))];
    const [products, services] = await Promise.all([
      tx.brandProduct.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true } }),
      tx.brandService.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true } }),
    ]);
    const productNames = new Map([...products, ...services].map((offering) => [offering.id, offering.name]));
    return toReview(plan, ideas, productNames);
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

// The distinct products the posts of a plan are about.
function productsOf(assignments: readonly { productId: string | null }[]): string[] {
  return [...new Set(assignments.flatMap((assignment) => (assignment.productId ? [assignment.productId] : [])))];
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';
}
