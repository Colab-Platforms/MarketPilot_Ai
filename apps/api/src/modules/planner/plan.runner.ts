import { Injectable, Logger } from '@nestjs/common';
import type { PostPlan, PostPlanItem } from '@prisma/client';
import {
  ErrorCode,
  PLAN_DAYS,
  PLAN_POSTS_PER_WEEK,
  planSettingsSchema,
  type PlanPeriod,
  type PlanSettings,
  postProductModeOf,
  type PostPlatform,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { CalendarReadService, toLocal, type PostActor } from '@/modules/calendar';
import { IdeasService, releaseClaims, type PlanIdea } from '@/modules/studio';
import { planCalendar, type PlannedSlot } from './engine/plan-calendar';
import { draftingBudgetMs } from './drafting-budget';
import { isTransientError } from './retry-backoff';
import { planItems, reviewMessage } from './engine/plan-items';
import { PlanFormatRegistry, type PlanItemPatch, type PlanStepContext } from './plan-format.registry';
import { addDays, PLAN_TIME, planSlots } from './plan-slots';

// A plan whose ideas have not moved for this long, and that no server is working on, is abandoned.
const BUILD_STALL_MS = 60 * 60_000;
const BUILD_STALLED = 'Gathering ideas stopped before it finished. Try again.';
// Only a plan being drafted has a clock. A plan under review or being gathered belongs to the owner and the
// scanner's own limits, so it never expires here.
const DRAFTING = ['queued', 'running'] as const;
// Plans the owner can still change or that are being drafted. Only these may be moved along.
const OPEN_STATUSES = ['building', 'review', 'queued', 'running'] as const;
const NO_IDEAS = 'Today’s ideas are all used. Plan again tomorrow';
const NO_ROOM = 'The next 7 days already have posts';
const NO_ACCESS = 'The person who asked for this plan can no longer create posts';
const SLOW = 'Making the drafts took too long. Try again';
const NO_PICTURES = 'No pictures were prepared for this plan. Try again';
// A plan that ends with no drafts must say why, even when no picture recorded a reason.
const NOTHING_DRAFTED = 'No drafts could be made for this plan. Try again';
const NO_SLOTS = 'No posting time is left in this period. Start a new plan with a later start day';
const GENERIC = 'We could not make this draft';

type PlanRow = PostPlan & { items: PostPlanItem[] };

// When the drafting window starts: the owner's confirmation, not when the plan was first asked for.
// Plans made before confirmation existed have none, so they keep the creation time.
export function draftingStartedAt(plan: { confirmedAt: Date | null; createdAt: Date }): Date {
  return plan.confirmedAt ?? plan.createdAt;
}

// The drafting window grows with the number of pictures (see drafting-budget.ts).
export function draftingExpired(
  plan: { status: string; confirmedAt: Date | null; createdAt: Date; items?: { status: string }[] },
  now: Date,
): boolean {
  if (!(DRAFTING as readonly string[]).includes(plan.status)) return false;
  const pictures = (plan.items ?? []).filter((item) => item.status !== 'removed').length;
  return now.getTime() - draftingStartedAt(plan).getTime() > draftingBudgetMs(pictures);
}

// Ideas are being gathered, nothing is working on them, and they have not moved for an hour.
export function buildStalled(
  plan: { createdAt: Date },
  batches: { status: string; live: boolean; touchedAt: Date | null }[],
  now: Date,
): boolean {
  const waiting = batches.filter((batch) => batch.status === 'queued' || batch.status === 'running');
  if (waiting.length === 0 || waiting.some((batch) => batch.live)) return false;
  const lastMoved = Math.max(...waiting.map((batch) => (batch.touchedAt ?? plan.createdAt).getTime()));
  return now.getTime() - lastMoved > BUILD_STALL_MS;
}

// The product a post was given when the plan was made (null: a brand post).
function productOf(settings: PlanSettings, slot: PlannedSlot): string | null {
  return settings.assignments?.find((assignment) => assignment.day === slot.day && assignment.time === slot.time)?.productId ?? null;
}

// A short week without a reason looks like a fault.
function shortfall(planned: number, unusedIdeas: number): string | null {
  if (planned >= PLAN_POSTS_PER_WEEK) return null;
  const why =
    unusedIdeas < PLAN_POSTS_PER_WEEK
      ? `only ${unusedIdeas} of today’s ideas had not been used yet. New ideas arrive tomorrow`
      : 'the other days already have posts';
  return `Planned ${planned} of ${PLAN_POSTS_PER_WEEK}: ${why}`;
}

// Moves one plan one step. Configured plans are prepared into reviewable items first; after the
// owner confirms them, each item goes through its format's handler (docs/AUTO_PLANNER.md).
@Injectable()
export class PlanRunner {
  private readonly logger = new Logger(PlanRunner.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ideas: IdeasService,
    private readonly calendar: CalendarReadService,
    private readonly formats: PlanFormatRegistry,
  ) {}

  async advance(planId: string, workspaceId: string): Promise<void> {
    let plan = await this.load(planId, workspaceId);
    const actor = await this.actorOf(plan);
    if (!actor) return this.finish(plan, NO_ACCESS);
    if (plan.status === 'building') return this.prepare(plan);
    // Under review or cancelled: nothing to move along, and nothing to expire.
    if (!(DRAFTING as readonly string[]).includes(plan.status)) return;
    if (draftingExpired(plan, new Date())) return this.finish(plan, SLOW);
    const timeZone = await this.timeZoneOf(plan);
    // A configured plan is only confirmed from its reviewed items, so an empty one has nothing to draft.
    if (plan.period !== null && plan.items.length === 0) return this.finish(plan, NO_PICTURES);

    // Plans made before configurable planning have no period; they keep the original path.
    if (plan.period === null && plan.items.length === 0) {
      await this.choose(plan);
      plan = await this.load(planId, workspaceId);
      if (plan.items.length === 0) return;
    }

    const making = plan.items.filter((i) => i.status === 'making');
    // Started one after another so each counts toward the daily limit before the next is checked.
    // The pictures themselves are then made at the same time.
    for (const item of plan.items.filter((i) => i.status === 'waiting')) {
      await this.attempt(item, async () => this.handlerOf(item).start(await this.contextOf(actor, plan, item, timeZone)));
    }
    await Promise.all(
      making.map((item) => this.attempt(item, async () => this.handlerOf(item).complete(await this.contextOf(actor, plan, item, timeZone)))),
    );

    const after = await this.load(planId, workspaceId);
    if (after.items.every((i) => i.status === 'done' || i.status === 'failed' || i.status === 'removed')) await this.finish(after);
  }

  // Turns a configured plan into the items the owner reviews. Waits while the ideas for its days
  // are being written, and does nothing if the plan was cancelled in the meantime.
  private async prepare(plan: PlanRow): Promise<void> {
    const settings = planSettingsSchema.parse(plan.config);
    // Times that have already passed in the brand's zone are skipped at this step, and counted in the review.
    const now = toLocal(new Date(), await this.timeZoneOf(plan));
    const { slots, passed } = planCalendar({
      period: plan.period as PlanPeriod,
      from: plan.fromDay!,
      postingDates: settings.postingDates,
      postingDays: settings.postingDays,
      postsPerDay: settings.postsPerDay,
      times: settings.times,
      dayTimes: settings.dayTimes,
      notBefore: now,
    });
    if (slots.length === 0) return this.finish(plan, NO_SLOTS);
    const days = [...new Set(slots.map((slot) => slot.day))];
    // With post-level products, each day's ideas are the plan's own: one per post. In manual mode each post
    // has the product the owner chose; in AI mode the model chooses it for that post.
    const mode = postProductModeOf(settings);
    const withPostProducts = mode !== 'legacy';
    const postsOf = (day: string) => slots.filter((slot) => slot.day === day);
    const batches = await Promise.all(
      days.map((day) =>
        withPostProducts
          ? this.ideas.planPostBatch(
              plan.workspaceId,
              plan.id,
              day,
              postsOf(day).map((slot, index) => ({
                position: index + 1,
                productId: mode === 'manual' ? productOf(settings, slot) : null,
                choose: mode === 'ai',
              })),
            )
          : this.ideas.planBatch(plan.workspaceId, day, settings.productIds),
      ),
    );
    if (buildStalled(plan, batches, new Date())) return this.finish(plan, BUILD_STALLED);
    if (batches.some((batch) => batch.status === 'queued' || batch.status === 'running')) return;

    const problems = batches.flatMap((batch) => (batch.status === 'failed' ? [batch.message ?? NO_IDEAS] : []));
    const pools = new Map<string, PlanIdea[]>(days.map((day, index) => [day, [...batches[index]!.ideas]]));
    const { posts } = await this.calendar.range(plan.workspaceId, { from: plan.fromDay!, to: plan.toDay! });
    const taken = new Set(posts.flatMap((p) => (p.day && p.time && p.approval !== 'rejected' ? [`${p.day} ${p.time}`] : [])));

    // Each post takes the idea made for its own slot, in the order of the day's posts.
    const ideaAt = new Map<string, PlanIdea>();
    if (withPostProducts) {
      days.forEach((day, index) =>
        postsOf(day).forEach((slot, position) => {
          const idea = batches[index]!.ideas[position];
          if (idea) ideaAt.set(`${slot.day} ${slot.time}`, idea);
        }),
      );
    }
    const items = planItems({
      plan,
      settings,
      slots,
      pools,
      taken,
      passed,
      ideaFor: withPostProducts ? (slot) => ideaAt.get(`${slot.day} ${slot.time}`) : undefined,
      // In AI mode the post's product is the one the idea was made for.
      productFor: mode === 'manual' ? (slot) => productOf(settings, slot) : undefined,
    });
    if (items.planned === 0) return this.finish(plan, problems[0] ?? reviewMessage(items, problems) ?? NO_IDEAS);

    await this.prisma.withTenant(plan.workspaceId, async (tx) => {
      const { count } = await tx.postPlan.updateMany({
        where: { id: plan.id, status: 'building' },
        data: { status: 'review', message: reviewMessage(items, problems), leaseUntil: null },
      });
      if (count === 0) return;
      await tx.postPlanItem.createMany({ data: items.rows });
    });
  }

  // The brand's zone decides which posting times are still ahead.
  private timeZoneOf(plan: PlanRow): Promise<string> {
    return this.prisma.withTenant(plan.workspaceId, async (tx) => {
      const brand = await tx.brand.findUniqueOrThrow({ where: { id: plan.brandId }, select: { timeZone: true } });
      return brand.timeZone;
    });
  }

  private load(planId: string, workspaceId: string): Promise<PlanRow> {
    return this.prisma.withTenant(workspaceId, (tx) =>
      tx.postPlan.findUniqueOrThrow({ where: { id: planId }, include: { items: { orderBy: { position: 'asc' } } } }),
    );
  }

  // One draft failing must not stop the others.
  private async attempt(item: PostPlanItem, step: () => Promise<PlanItemPatch | null>): Promise<void> {
    try {
      const patch = await step();
      if (patch) await this.update(item, patch);
    } catch (error) {
      // Over a limit: leave the item for a later tick, until the plan gives up.
      if (error instanceof DomainError && error.code === ErrorCode.RateLimited) return;
      // A temporary failure is the scanner's to retry later; it must not end the item.
      if (isTransientError(error)) throw error;
      this.logger.warn(`Plan item ${item.id} failed (${error instanceof Error ? error.message : 'unknown'})`);
      await this.update(item, { status: 'failed', message: error instanceof DomainError ? error.message : GENERIC });
    }
  }

  private handlerOf(item: PostPlanItem) {
    return this.formats.handlerFor(item.format);
  }

  private async contextOf(actor: PostActor, plan: PlanRow, item: PostPlanItem, timeZone: string): Promise<PlanStepContext> {
    const platforms = item.platforms.length > 0 ? (item.platforms as PostPlatform[]) : await this.platformsOf(plan);
    return { actor, plan, item, platforms, timeZone };
  }

  // Original weekly plans: today's unused ideas, spread over the coming week.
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
          format: 'image',
          platforms: [],
        })),
        skipDuplicates: true,
      }),
    );
  }

  // Original weekly plans post to the connected accounts, or Instagram when none is connected.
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

  // Ends a plan that cannot continue, such as after its retries ran out. Only an open plan is affected.
  async fail(planId: string, workspaceId: string, message: string): Promise<void> {
    return this.finish(await this.load(planId, workspaceId), message);
  }

  // Only an open plan is finished. A plan cancelled while it was being worked on stays cancelled.
  private async finish(plan: PlanRow, problem?: string): Promise<void> {
    const drafted = plan.items.filter((i) => i.status === 'done').length;
    const failed = plan.items.find((i) => i.status === 'failed')?.message;
    await this.prisma.withTenant(plan.workspaceId, async (tx) => {
      const { count } = await tx.postPlan.updateMany({
        where: { id: plan.id, status: { in: [...OPEN_STATUSES] } },
        data: {
          status: drafted > 0 ? 'ready' : 'failed',
          message: problem ?? failed ?? plan.message ?? (drafted > 0 ? null : NOTHING_DRAFTED),
          leaseUntil: null,
          finishedAt: new Date(),
        },
      });
      // A closed plan gives back the unused ideas it reserved; ideas it used stay used.
      if (count > 0) await releaseClaims(tx, plan.id);
    });
  }
}
