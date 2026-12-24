import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { IdeaBatch as BatchRow, IdeaKind, Prisma } from '@prisma/client';
import { LIVE_BRAND } from '@/common';
import type { Env } from '@/config';
import { PrismaService } from '@/infra/prisma';
import { AiService } from '@/modules/ai';
import { EntitlementService } from '@/modules/billing';
import { IdeaBatchRunner, type PlanSlot } from './idea-batch.runner';
import { claimIdea, recoverStaleClaims, reusableCandidates } from './idea-claims';
import { dayAsDate, daysAhead, localDay, localHour } from './idea-day';
import { planScopeOf, scopeOf } from './idea-scope';

const TICK_MS = 60_000;
// Ideas are ready before owners open the app.
const NIGHTLY_FROM_HOUR = 5;
const ACTIVE_WITHIN_MS = 7 * 24 * 60 * 60_000;
// Longer than a batch takes (two model calls at most), so a held batch is only taken over when its holder died.
const LEASE_MS = 5 * 60_000;
const KINDS: IdeaKind[] = ['post', 'reel'];
// Monthly plans reach a month ahead, so batches for future days are built ahead of time too.
const MAX_DAYS_AHEAD = 31;

// Queues and builds daily idea batches (docs/DAILY_IDEAS.md), claimed with a lease from the
// database like clips and renders, so several servers can run it safely.
@Injectable()
export class IdeaScanner implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(IdeaScanner.name);
  private timer: NodeJS.Timeout | null = null;
  private busy = false;
  private readonly maxAttempts: number;
  // The day this server last queued the nightly batches. Creating them is idempotent anyway.
  private queuedDay: string | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly runner: IdeaBatchRunner,
    private readonly entitlements: EntitlementService,
    config: ConfigService<Env, true>,
  ) {
    this.maxAttempts = config.get('IDEA_BATCH_MAX_ATTEMPTS', { infer: true });
  }

  onApplicationBootstrap(): void {
    if (!this.ai.available) return;
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  // Build-on-visit: a batch was just queued for someone waiting.
  wake(): void {
    if (this.ai.available) void this.tick();
  }

  // Creates today's queued batches for one brand. Safe to repeat: the batch is unique per brand, day and kind.
  async queueFor(workspaceId: string, brandId: string, day = localDay()): Promise<void> {
    const earlier = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.ideaBatch.count({ where: { brandId, day: { not: dayAsDate(day) } } }),
    );
    if (!(await this.entitlements.mayQueueIdeas(workspaceId, earlier > 0))) return;
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.ideaBatch.createMany({
        data: KINDS.map((kind) => ({ workspaceId, brandId, day: dayAsDate(day), kind })),
        skipDuplicates: true,
      }),
    );
  }

  private async tick(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.queueNightly();
      for (let batch = await this.claim(); batch; batch = await this.claim()) await this.runner.build(batch);
    } catch (error) {
      this.logger.warn(`Ideas scan failed (${error instanceof Error ? error.message : 'unknown'})`);
    } finally {
      this.busy = false;
    }
  }

  // The connection role bypasses RLS, which finding work across workspaces needs. Every write
  // goes through withTenant, so tenant isolation still holds for anything that changes.
  private async queueNightly(): Promise<void> {
    const day = localDay();
    if (this.queuedDay === day || localHour() < NIGHTLY_FROM_HOUR) return;
    const sessions = await this.prisma.authSession.findMany({
      where: { lastUsedAt: { gt: new Date(Date.now() - ACTIVE_WITHIN_MS) }, revokedAt: null },
      select: { workspaceId: true },
      distinct: ['workspaceId'],
    });
    const brands = await this.prisma.brand.findMany({
      where: { workspaceId: { in: sessions.map((s) => s.workspaceId) }, ...LIVE_BRAND },
      select: { id: true, workspaceId: true },
    });
    for (const brand of brands) await this.queueFor(brand.workspaceId, brand.id, day);
    this.queuedDay = day;
    if (brands.length > 0) this.logger.log(`Queued daily ideas for ${brands.length} brands`);
  }

  // Queues a post batch for one day and product selection, for a plan being prepared.
  // Safe to repeat: the batch is unique per brand, day, kind and scope.
  async queuePostBatch(workspaceId: string, brandId: string, day: string, productIds: string[]): Promise<void> {
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.ideaBatch.createMany({
        data: [{ workspaceId, brandId, day: dayAsDate(day), kind: 'post', scope: scopeOf(productIds), productIds }],
        skipDuplicates: true,
      }),
    );
  }

  // A plan's ideas for one day, one per post with its product. In AI mode some posts reuse unused ideas: they
  // are claimed here, in the same transaction that creates the batch, and the batch records which. If the batch
  // already exists (a concurrent request), the transaction fails and every claim it made is rolled back.
  async queuePlanBatch(workspaceId: string, brandId: string, planId: string, day: string, slots: PlanSlot[]): Promise<void> {
    const scope = planScopeOf(planId);
    await this.prisma.withTenant(workspaceId, async (tx) => {
      const chosen = slots.filter((slot) => slot.choose);
      const reused = new Map<number, string>();
      if (chosen.length > 0) {
        await recoverStaleClaims(tx);
        const candidates = await reusableCandidates(tx, brandId, new Date());
        for (const slot of chosen) {
          // A candidate another plan has just taken is passed over; the post is made new if none is left.
          let claimed: string | null = null;
          while (claimed === null && candidates.length > 0) {
            const candidate = candidates.shift()!;
            if (await claimIdea(tx, planId, candidate.id)) claimed = candidate.id;
          }
          if (claimed === null) break;
          reused.set(slot.position, claimed);
        }
      }
      const productIds = [...new Set(slots.flatMap((slot) => (slot.productId ? [slot.productId] : [])))];
      const inputs = {
        slots: slots.map((slot) => ({
          position: slot.position,
          productId: slot.productId,
          choose: slot.choose === true,
          reusedIdeaId: reused.get(slot.position) ?? null,
        })),
      };
      const allReused = slots.every((slot) => reused.has(slot.position));
      await tx.ideaBatch.create({
        data: {
          workspaceId,
          brandId,
          day: dayAsDate(day),
          kind: 'post',
          scope,
          productIds,
          inputs,
          status: allReused ? 'ready' : 'queued',
          ...(allReused ? { finishedAt: new Date() } : {}),
        },
      });
    });
  }

  // One post's new idea, for the product it has now (see IdeaBatchRunner.draftPostIdea).
  draftPostIdea(batch: BatchRow, slot: PlanSlot, position: number): Promise<Prisma.DailyIdeaUncheckedCreateInput> {
    return this.runner.draftPostIdea(batch, slot, position);
  }

  private async claim(): Promise<BatchRow | null> {
    const now = new Date();
    const today = localDay();
    const due = await this.prisma.ideaBatch.findFirst({
      where: {
        day: { gte: dayAsDate(today), lte: dayAsDate(daysAhead(today, MAX_DAYS_AHEAD)) },
        attempts: { lt: this.maxAttempts },
        brand: LIVE_BRAND,
        OR: [{ status: 'queued' }, { status: 'running', leaseUntil: { lt: now } }],
      },
      orderBy: { createdAt: 'asc' },
    });
    if (!due) return null;
    // Only one server wins: the update matches only while the row is still unclaimed.
    const claimed = await this.prisma.withTenant(due.workspaceId, (tx) =>
      tx.ideaBatch.updateMany({
        where: { id: due.id, status: due.status, attempts: due.attempts },
        data: {
          status: 'running',
          leaseUntil: new Date(now.getTime() + LEASE_MS),
          attempts: { increment: 1 },
          startedAt: now,
        },
      }),
    );
    if (claimed.count === 0) return this.claim();
    return { ...due, status: 'running', attempts: due.attempts + 1 };
  }
}
