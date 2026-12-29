import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { DailyIdea as IdeaRow, IdeaBatch as BatchRow, Prisma } from '@prisma/client';
import {
  ErrorCode,
  ideaPrefillSchema,
  ideaReasonTypeSchema,
  type DailyIdea,
  type IdeaKind,
  type IdeasResponse,
  type PostPrefill,
  upcomingOccasions,
} from '@marketpilot/contracts';
import type { Env } from '@/config';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { AiService } from '@/modules/ai';
import { BrandProfileService } from '@/modules/brand';
import type { AuthPrincipal } from '@/modules/identity';
import { GENERATE_ROLES } from '../images/image-generation.service';
import { dateAsDay, dayAsDate, localDay } from './idea-day';
import { IdeaScanner } from './idea.scanner';
import { ALL_PRODUCTS_SCOPE, PLAN_SCOPE_PREFIX, planScopeOf, scopeOf } from './idea-scope';
import type { PlanSlot } from './idea-batch.runner';

const CAN_USE = new Set<string>(GENERATE_ROLES);
const REBUILD_ROLES = new Set(['owner', 'admin']);
const LOST = 'We could not write today’s ideas. They will be back tomorrow.';
const retriesExhausted = (attempts: number) =>
  `Ideas could not be written for this day after ${attempts} tries. Try again tomorrow or choose other products.`;

type BatchWithIdeas = BatchRow & { ideas: IdeaRow[] };

// `touchedAt`: when the batch last changed. `live`: a server holds a running batch with an unexpired lease.
export interface PlanBatchState {
  status: 'queued' | 'running' | 'ready' | 'failed';
  ideas: PlanIdea[];
  message: string | null;
  touchedAt: Date | null;
  live: boolean;
}

// Waiting before a failed batch is tried again: one minute, doubling each time, at most fifteen.
const BASE_RETRY_DELAY_MS = 60_000;
const MAX_RETRY_DELAY_MS = 15 * 60_000;
export function batchRetryDelayMs(attempts: number): number {
  return Math.min(MAX_RETRY_DELAY_MS, BASE_RETRY_DELAY_MS * 2 ** Math.max(0, attempts - 1));
}

// What the weekly planner needs of a post idea.
export interface PlanIdea {
  id: string;
  title: string;
  hook: string;
  reason: string;
  prefill: PostPrefill;
  // Set when the idea is about a dated occasion.
  occasionDate: string | null;
}

@Injectable()
export class IdeasService {
  private readonly maxAttempts: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly profiles: BrandProfileService,
    private readonly scanner: IdeaScanner,
    config: ConfigService<Env, true>,
  ) {
    this.maxAttempts = config.get('IDEA_BATCH_MAX_ATTEMPTS', { infer: true });
  }

  // Today's ideas of one kind. A missing batch is queued now (build on visit); the client polls.
  async today(principal: Pick<AuthPrincipal, 'workspaceId'>, kind: IdeaKind): Promise<IdeasResponse> {
    if (!this.ai.available) return { available: false, batch: null };
    const { workspaceId } = principal;
    const day = localDay();
    const read = () =>
      this.prisma.withTenant(workspaceId, async (tx) => {
        const brandId = await this.profiles.brandIdOf(tx, workspaceId);
        const batch = await tx.ideaBatch.findUnique({
          where: { brandId_day_kind_scope: { brandId, day: dayAsDate(day), kind, scope: ALL_PRODUCTS_SCOPE } },
          include: { ideas: { orderBy: { position: 'asc' } } },
        });
        return { brandId, batch };
      });

    const first = await read();
    let { batch } = first;
    if (!batch) {
      await this.scanner.queueFor(workspaceId, first.brandId, day);
      this.scanner.wake();
      ({ batch } = await read());
    }
    return { available: true, batch: batch ? present(batch, this.maxAttempts) : null };
  }

  // The post ideas for one day and product selection, for a plan being prepared. A missing batch
  // is queued; the caller waits for `ready` and asks again.
  async planBatch(workspaceId: string, day: string, productIds: string[]): Promise<PlanBatchState> {
    const scope = scopeOf(productIds);
    const found = await this.readBatch(workspaceId, day, scope);
    if (!found.batch) {
      await this.scanner.queuePostBatch(workspaceId, found.brandId, day, productIds);
      this.scanner.wake();
      return { status: 'queued', ideas: [], message: null, touchedAt: null, live: false };
    }
    return this.answerFor(workspaceId, day, scope, found.batch);
  }

  // A plan's ideas for one day: one idea per post, each for the product that post was given.
  async planPostBatch(workspaceId: string, planId: string, day: string, slots: PlanSlot[]): Promise<PlanBatchState> {
    const scope = planScopeOf(planId);
    const found = await this.readBatch(workspaceId, day, scope);
    if (!found.batch) {
      try {
        await this.scanner.queuePlanBatch(workspaceId, found.brandId, planId, day, slots);
      } catch (error) {
        // Another request queued this day first; its batch is the one to answer with.
        if (!isUniqueViolation(error)) throw error;
      }
      this.scanner.wake();
      const queued = await this.readBatch(workspaceId, day, scope);
      if (!queued.batch) return { status: 'queued', ideas: [], message: null, touchedAt: null, live: false };
      return this.planBatchAnswer(workspaceId, day, scope, queued.batch);
    }
    return this.planBatchAnswer(workspaceId, day, scope, found.batch);
  }

  // A plan day's answer in post order: a reused idea for each post that reused one, and the generated idea
  // for each other post. The planner maps the list to posts by position.
  private async planBatchAnswer(workspaceId: string, day: string, scope: string, batch: BatchWithIdeas): Promise<PlanBatchState> {
    const state = await this.answerFor(workspaceId, day, scope, batch);
    if (state.status !== 'ready') return state;
    const reusedIds = [...reusedOf(batch.inputs).values()];
    if (reusedIds.length === 0) return state;
    const reusedRows = await this.prisma.withTenant(workspaceId, (tx) => tx.dailyIdea.findMany({ where: { id: { in: reusedIds } } }));
    const rowById = new Map(reusedRows.map((row) => [row.id, row]));
    const generated = new Map(batch.ideas.map((row) => [row.position, row]));
    const occasions = upcomingOccasions(day, 14);
    const ideas = postsOf(batch.inputs).flatMap(({ position, reusedIdeaId }) => {
      const row = reusedIdeaId ? rowById.get(reusedIdeaId) : generated.get(position);
      return row ? (planIdea(row, occasions) ?? []) : [];
    });
    return { ...state, ideas };
  }

  // One post's idea made again for the product it has now. Nothing is stored here: the caller stores the
  // result only if the plan is still as it was, so the previous idea stays until the new one is ready.
  async regeneratePostIdea(workspaceId: string, planId: string, day: string, slot: PlanSlot): Promise<Prisma.DailyIdeaUncheckedCreateInput> {
    const found = await this.readBatch(workspaceId, day, planScopeOf(planId));
    if (!found.batch || found.batch.status !== 'ready') {
      throw new DomainError(ErrorCode.Conflict, 'The ideas for this day are not ready yet', 409);
    }
    const position = Math.max(0, ...found.batch.ideas.map((idea) => idea.position)) + 1;
    return this.scanner.draftPostIdea(found.batch, slot, position);
  }

  private async answerFor(workspaceId: string, day: string, scope: string, batch: BatchWithIdeas): Promise<PlanBatchState> {
    if (this.retryDue(batch, new Date())) {
      const retried = await this.retryFailed(workspaceId, batch.id, batch.attempts);
      if (retried) return retried;
      // Another request moved the batch first; answer with its state now.
      return this.stateOf((await this.readBatch(workspaceId, day, scope)).batch, day, new Date());
    }
    return this.stateOf(batch, day, new Date());
  }

  // Which of these days already have their ideas in this scope, so a plan can show its progress.
  async readyDays(workspaceId: string, days: readonly string[], scope: string): Promise<Set<string>> {
    if (days.length === 0) return new Set();
    const batches = await this.prisma.withTenant(workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, workspaceId);
      return tx.ideaBatch.findMany({
        where: { brandId, kind: 'post', scope, status: 'ready', day: { in: days.map(dayAsDate) } },
        select: { day: true },
      });
    });
    return new Set(batches.map((batch) => dateAsDay(batch.day)));
  }

  private async readBatch(workspaceId: string, day: string, scope: string) {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, workspaceId);
      const batch = await tx.ideaBatch.findUnique({
        where: { brandId_day_kind_scope: { brandId, day: dayAsDate(day), kind: 'post', scope } },
        include: { ideas: { orderBy: { position: 'asc' } } },
      });
      return { brandId, batch };
    });
  }

  // A failed batch is tried again only while it has attempts left, and only after its backoff has passed.
  private retryDue(batch: BatchWithIdeas, now: Date): boolean {
    if (batch.status !== 'failed' || batch.attempts >= this.maxAttempts) return false;
    const failedAt = batch.finishedAt ?? batch.updatedAt;
    return now.getTime() - failedAt.getTime() >= batchRetryDelayMs(batch.attempts);
  }

  // Puts a failed batch back in the queue, once. The conditional update is what makes a second request
  // (or another server) lose the race instead of queuing it again.
  private async retryFailed(workspaceId: string, batchId: string, attempts: number): Promise<PlanBatchState | null> {
    const { count } = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.ideaBatch.updateMany({
        where: { id: batchId, status: 'failed', attempts: { lt: this.maxAttempts } },
        data: { status: 'queued', message: null, leaseUntil: null, finishedAt: null },
      }),
    );
    if (count === 0 || attempts >= this.maxAttempts) return null;
    this.scanner.wake();
    return { status: 'queued', ideas: [], message: null, touchedAt: new Date(), live: false };
  }

  private stateOf(batch: BatchWithIdeas | null, day: string, now: Date): PlanBatchState {
    if (!batch) return { status: 'queued', ideas: [], message: null, touchedAt: null, live: false };
    const touchedAt = batch.finishedAt ?? batch.updatedAt;
    if (batch.status === 'failed') {
      const exhausted = batch.attempts >= this.maxAttempts;
      // Not due yet: it waits in the queue for its backoff, and nothing is run.
      if (!exhausted && !this.retryDue(batch, now)) return { status: 'queued', ideas: [], message: null, touchedAt, live: false };
      return { status: 'failed', ideas: [], message: exhausted ? retriesExhausted(this.maxAttempts) : batch.message, touchedAt, live: false };
    }
    if (batch.status === 'running') {
      const leaseHeld = (batch.leaseUntil ?? new Date(0)) > now;
      // A crashed server on its last attempt will never be claimed again: report it, rather than wait forever.
      if (!leaseHeld && batch.attempts >= this.maxAttempts) {
        return { status: 'failed', ideas: [], message: retriesExhausted(this.maxAttempts), touchedAt, live: false };
      }
      return { status: 'running', ideas: [], message: null, touchedAt, live: leaseHeld };
    }
    if (batch.status !== 'ready') return { status: batch.status, ideas: [], message: null, touchedAt, live: false };
    const occasions = upcomingOccasions(day, 14);
    const ideas = batch.ideas.filter((row) => row.status === 'new').flatMap((row) => planIdea(row, occasions) ?? []);
    return { status: 'ready', ideas, message: null, touchedAt, live: false };
  }

  // Today's post ideas nobody has used or dismissed yet. Call after `today` says the batch is ready.
  async unusedPostIdeas(workspaceId: string): Promise<PlanIdea[]> {
    const day = localDay();
    const rows = await this.prisma.withTenant(workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, workspaceId);
      return tx.dailyIdea.findMany({
        where: { status: 'new', batch: { brandId, day: dayAsDate(day), kind: 'post', NOT: { scope: { startsWith: PLAN_SCOPE_PREFIX } } } },
        orderBy: { position: 'asc' },
      });
    });
    const occasions = upcomingOccasions(day, 14);
    return rows.flatMap((row) => planIdea(row, occasions) ?? []);
  }

  async postIdea(workspaceId: string, id: string): Promise<PlanIdea | null> {
    const row = await this.prisma.withTenant(workspaceId, (tx) => tx.dailyIdea.findUnique({ where: { id } }));
    return row ? planIdea(row, []) : null;
  }

  // The planner has started an image from this idea, so Create stops offering it as new.
  async markDrafted(workspaceId: string, id: string, generationId: string): Promise<void> {
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.dailyIdea.updateMany({ where: { id }, data: { status: 'used', usedAt: new Date(), generationId } }),
    );
  }

  // After a new content strategy is approved, today's ideas are made again, unless the owner has
  // already acted on them or a plan holds one.
  async refreshToday(workspaceId: string): Promise<void> {
    const { count } = await this.prisma.withTenant(workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, workspaceId);
      return tx.ideaBatch.updateMany({
        where: {
          brandId,
          day: dayAsDate(localDay()),
          scope: ALL_PRODUCTS_SCOPE,
          status: { in: ['ready', 'failed'] },
          ideas: { none: { OR: [{ status: 'used' }, { claimedByPlanId: { not: null } }] } },
        },
        data: { status: 'queued', attempts: 0, leaseUntil: null, message: null, finishedAt: null },
      });
    });
    if (count > 0) this.scanner.wake();
  }

  // Puts today's failed batches back in the queue. Ready batches are left alone so used ideas stay.
  async rebuildFailed(principal: AuthPrincipal, kind: IdeaKind): Promise<{ requeued: number }> {
    if (!REBUILD_ROLES.has(principal.role)) throw new DomainError(ErrorCode.Forbidden, 'Only an owner or admin can rebuild ideas', 403);
    if (!this.ai.available) throw new DomainError(ErrorCode.Conflict, 'AI is not set up on this server', 409);
    const { count } = await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, principal.workspaceId);
      return tx.ideaBatch.updateMany({
        where: { brandId, kind, day: dayAsDate(localDay()), status: 'failed' },
        data: { status: 'queued', attempts: 0, leaseUntil: null, message: null, finishedAt: null },
      });
    });
    if (count > 0) this.scanner.wake();
    return { requeued: count };
  }

  async use(principal: AuthPrincipal, id: string): Promise<DailyIdea> {
    return this.mark(principal, id, 'used');
  }

  async dismiss(principal: AuthPrincipal, id: string): Promise<DailyIdea> {
    return this.mark(principal, id, 'dismissed');
  }

  private async mark(principal: AuthPrincipal, id: string, status: 'used' | 'dismissed'): Promise<DailyIdea> {
    if (!CAN_USE.has(principal.role)) throw new DomainError(ErrorCode.Forbidden, 'Your role cannot use ideas', 403);
    const row = await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      const found = await tx.dailyIdea.findUnique({ where: { id } });
      if (!found) throw new DomainError(ErrorCode.NotFound, 'This idea no longer exists', 404);
      // Using an idea twice is fine (the owner may make it again); it keeps its first time.
      return tx.dailyIdea.update({
        where: { id },
        data: { status, ...(status === 'used' && !found.usedAt && { usedAt: new Date() }) },
      });
    });
    const idea = presentIdea(row);
    if (!idea) throw new DomainError(ErrorCode.Conflict, 'This idea cannot be used', 409);
    return idea;
  }
}

function present(batch: BatchWithIdeas, maxAttempts: number): NonNullable<IdeasResponse['batch']> {
  // A batch whose server died on its last attempt would otherwise look busy forever.
  const lost = batch.status === 'running' && batch.attempts >= maxAttempts && (batch.leaseUntil ?? new Date(0)) < new Date();
  return {
    kind: batch.kind,
    day: dateAsDay(batch.day),
    status: lost ? 'failed' : batch.status,
    message: lost ? LOST : batch.message,
    ideas: batch.ideas
      .filter((idea) => idea.status !== 'dismissed')
      .map(presentIdea)
      .filter((idea): idea is DailyIdea => idea !== null),
  };
}

// The idea each post reused, by the post's position. Posts that generated theirs are not listed.
function reusedOf(inputs: BatchRow['inputs']): Map<number, string> {
  return new Map(postsOf(inputs).flatMap(({ position, reusedIdeaId }) => (reusedIdeaId ? [[position, reusedIdeaId] as const] : [])));
}

// Every post of a plan day in position order, with the idea it reused if any.
function postsOf(inputs: BatchRow['inputs']): { position: number; reusedIdeaId: string | null }[] {
  const slots = (inputs as { slots?: { position: number; reusedIdeaId?: string | null }[] } | null)?.slots ?? [];
  return slots.map((slot) => ({ position: slot.position, reusedIdeaId: slot.reusedIdeaId ?? null })).sort((a, b) => a.position - b.position);
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === 'P2002';
}

function planIdea(row: IdeaRow, occasions: { id: string; date: string }[]): PlanIdea | null {
  const idea = presentIdea(row);
  if (!idea || idea.prefill.kind !== 'post') return null;
  const signal = (row.whyNow as { signalId?: unknown } | null)?.signalId;
  return {
    id: idea.id,
    title: idea.title,
    hook: idea.hook,
    reason: idea.whyNow.label,
    prefill: idea.prefill,
    occasionDate: occasions.find((o) => signal === `occasion-${o.id}`)?.date ?? null,
  };
}

// Stored JSON is re-checked on the way out; a row that no longer fits the contract is skipped.
function presentIdea(row: IdeaRow): DailyIdea | null {
  const prefill = ideaPrefillSchema.safeParse(row.prefill);
  const why = row.whyNow as { type?: unknown; label?: unknown } | null;
  const type = ideaReasonTypeSchema.safeParse(why?.type);
  if (!prefill.success || !type.success) return null;
  return {
    id: row.id,
    position: row.position,
    productId: row.productId,
    productName: row.productName,
    title: row.title,
    hook: row.hook,
    whyNow: { type: type.data, label: typeof why?.label === 'string' ? why.label : '' },
    format: row.format,
    prefill: prefill.data,
    status: row.status,
    pillar: row.pillarName,
    planned: row.planned,
  };
}
