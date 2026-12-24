import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { PLAN_POSTS_PER_WEEK } from '@marketpilot/contracts';
import { LIVE_BRAND } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { PlanRunner } from './plan.runner';
import { isTransientError, RetryBackoff } from './retry-backoff';

const RETRIES_EXHAUSTED = 'We could not finish this plan because the database or AI service kept failing. Try again later.';

const TICK_MS = 5_000;
const WEEKLY_CHECK_MS = 60 * 60_000;
// Plans the scanner moves along: being prepared, or being drafted. Review waits for the owner.
const OPEN_STATUSES = ['building', 'queued', 'running'] as const;
type OpenStatus = (typeof OPEN_STATUSES)[number];
// Longer than one step takes, so a held plan is only taken over when its holder died.
const LEASE_MS = 5 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
const ACTIVE_WITHIN_MS = 7 * DAY_MS;

// Moves open plans along and starts next week's for brands that asked for it. Claimed with a
// lease from the database like ideas and clips, so several servers can run it safely.
@Injectable()
export class PlanScanner implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(PlanScanner.name);
  private timer: NodeJS.Timeout | null = null;
  private busy = false;
  private weeklyCheckedAt = 0;
  private readonly backoff = new RetryBackoff();

  constructor(
    private readonly prisma: PrismaService,
    private readonly runner: PlanRunner,
  ) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  wake(): void {
    void this.tick();
  }

  private async tick(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.queueWeekly();
      // The connection role bypasses RLS, which finding work across workspaces needs.
      const open = await this.prisma.postPlan.findMany({
        where: { status: { in: [...OPEN_STATUSES] }, brand: LIVE_BRAND, OR: [{ leaseUntil: null }, { leaseUntil: { lt: new Date() } }] },
        orderBy: { createdAt: 'asc' },
        take: 20,
      });
      for (const plan of open) await this.step(plan.id, plan.workspaceId, plan.leaseUntil, plan.status as OpenStatus);
    } catch (error) {
      this.logger.warn(`Plan scan failed (${error instanceof Error ? error.message : 'unknown'})`);
    } finally {
      this.busy = false;
    }
  }

  // The claim matches the status the scanner read, so a plan another worker has moved on is not taken.
  // Only a queued plan becomes running here; a building plan stays building so the runner prepares it.
  private async step(id: string, workspaceId: string, heldUntil: Date | null, heldStatus: OpenStatus): Promise<void> {
    const claimed = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.postPlan.updateMany({
        where: { id, leaseUntil: heldUntil, status: heldStatus },
        data: { status: heldStatus === 'queued' ? 'running' : heldStatus, leaseUntil: new Date(Date.now() + LEASE_MS) },
      }),
    );
    if (claimed.count === 0) return;
    // A temporary failure keeps the plan's lease until the backoff passes, so the scanner skips it until then.
    let retryAt: Date | null = null;
    try {
      await this.runner.advance(id, workspaceId);
      this.backoff.reset(id);
    } catch (error) {
      if (!isTransientError(error)) throw error;
      const delay = this.backoff.next(id);
      if (delay === null) {
        this.logger.warn(`Plan ${id} gave up after repeated temporary failures`);
        await this.runner.fail(id, workspaceId, RETRIES_EXHAUSTED);
      } else {
        retryAt = new Date(Date.now() + delay);
        this.logger.warn(`Plan ${id} hit a temporary failure; trying again after ${delay} ms`);
      }
    } finally {
      await this.prisma.withTenant(workspaceId, (tx) =>
        tx.postPlan.updateMany({ where: { id }, data: { leaseUntil: retryAt } }),
      );
    }
  }

  // Every drafted post costs an image, so a brand is skipped while nobody is signing in or the
  // last drafts are still unanswered.
  private async queueWeekly(): Promise<void> {
    const now = Date.now();
    if (now - this.weeklyCheckedAt < WEEKLY_CHECK_MS) return;
    this.weeklyCheckedAt = now;
    const settings = await this.prisma.plannerSetting.findMany({ where: { enabled: true, brand: LIVE_BRAND } });
    for (const { workspaceId, brandId, enabledByUserId } of settings) {
      const [active, waiting, latest] = await Promise.all([
        this.prisma.authSession.count({
          where: { workspaceId, revokedAt: null, lastUsedAt: { gt: new Date(now - ACTIVE_WITHIN_MS) } },
        }),
        this.prisma.post.count({
          where: { brandId, source: 'planner', approval: 'pending', deletedAt: null, scheduledAt: { gt: new Date(now) } },
        }),
        this.prisma.postPlan.findFirst({ where: { brandId }, orderBy: { createdAt: 'desc' } }),
      ]);
      if (active === 0 || waiting >= PLAN_POSTS_PER_WEEK) continue;
      // A week that failed outright is tried again the next day.
      const wait = latest?.status === 'failed' ? DAY_MS : 7 * DAY_MS;
      if (latest && now - latest.createdAt.getTime() < wait) continue;
      await this.prisma.withTenant(workspaceId, (tx) =>
        tx.postPlan.createMany({
          data: [{ workspaceId, brandId, requestedByUserId: enabledByUserId }],
          skipDuplicates: true,
        }),
      );
    }
  }
}
