import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PostTarget } from '@prisma/client';
import { LIVE_BRAND } from '@/common';
import type { Env } from '@/config';
import { PrismaService } from '@/infra/prisma';
import { PublishService } from './publish.service';

const TICK_MS = 60_000;
// Longer than one publish attempt; a target held past this was abandoned by a crashed server.
const LEASE_MS = 5 * 60_000;
const READY = ['waiting', 'retry_wait'] as const;
const INTERRUPTED = 'This post was interrupted while going out. Check your Page before posting again.';

// Claims due, approved targets from the database, so the schedule stays in Postgres and several
// servers can run safely (docs/CALENDAR.md section 4). Off unless PUBLISHING_ENABLED=true,
// because it posts to real accounts.
@Injectable()
export class PublishScanner implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(PublishScanner.name);
  private readonly enabled: boolean;
  private timer: NodeJS.Timeout | null = null;
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly publisher: PublishService,
    config: ConfigService<Env, true>,
  ) {
    this.enabled = config.get('PUBLISHING_ENABLED', { infer: true });
  }

  onApplicationBootstrap(): void {
    if (!this.enabled) return;
    this.logger.log('Publishing is on: due posts will go to the connected accounts');
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  private async tick(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.releaseAbandoned();
      for (let target = await this.claim(); target; target = await this.claim()) await this.publisher.run(target);
    } catch (error) {
      this.logger.warn(`Publish scan failed (${error instanceof Error ? error.message : 'unknown'})`);
    } finally {
      this.busy = false;
    }
  }

  // The connection role bypasses RLS for this scan across workspaces; writes use withTenant.
  private async claim(): Promise<PostTarget | null> {
    const now = new Date();
    const candidate = await this.prisma.postTarget.findFirst({
      where: { status: { in: [...READY] }, dueAt: { lte: now }, post: { approval: 'approved', deletedAt: null, brand: LIVE_BRAND } },
      orderBy: { dueAt: 'asc' },
    });
    if (!candidate) return null;
    const won = await this.prisma.postTarget.updateMany({
      where: { id: candidate.id, status: { in: [...READY] } },
      data: { status: 'publishing', leaseUntil: new Date(now.getTime() + LEASE_MS), attempts: { increment: 1 } },
    });
    return won.count === 1 ? { ...candidate, attempts: candidate.attempts + 1 } : this.claim();
  }

  // Never resend a post whose outcome is unknown: it may already be public.
  private async releaseAbandoned(): Promise<void> {
    const abandoned = await this.prisma.postTarget.findMany({
      where: { status: 'publishing', leaseUntil: { lt: new Date() } },
      select: { id: true, workspaceId: true },
    });
    for (const { id, workspaceId } of abandoned) {
      await this.prisma.withTenant(workspaceId, (tx) =>
        tx.postTarget.updateMany({
          where: { id, status: 'publishing' },
          data: { status: 'failed', errorCode: 'interrupted', errorMessage: INTERRUPTED, leaseUntil: null },
        }),
      );
    }
  }
}
