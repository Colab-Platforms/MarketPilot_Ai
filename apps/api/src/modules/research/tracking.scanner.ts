import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LIVE_BRAND } from '@/common';
import type { Env } from '@/config';
import { PrismaService } from '@/infra/prisma';
import { TrackedAccountService } from './tracked-account.service';

const TICK_MS = 60 * 60_000;
const READ_EVERY_MS = 23 * 60 * 60_000;
const BATCH = 50;

// One reading a day for every watched account. Same switch as the other jobs that call Meta.
@Injectable()
export class TrackingScanner implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(TrackingScanner.name);
  private readonly enabled: boolean;
  private timer: NodeJS.Timeout | null = null;
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly accounts: TrackedAccountService,
    config: ConfigService<Env, true>,
  ) {
    this.enabled = config.get('PUBLISHING_ENABLED', { infer: true });
  }

  onApplicationBootstrap(): void {
    if (!this.enabled) return;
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
      // The connection role bypasses RLS for this cross-workspace read; writes use withTenant.
      const due = await this.prisma.trackedAccount.findMany({
        where: {
          brand: LIVE_BRAND,
          OR: [{ checkedAt: null }, { checkedAt: { lt: new Date(Date.now() - READ_EVERY_MS) } }],
        },
        select: { id: true, workspaceId: true, brandId: true, username: true },
        orderBy: { checkedAt: { sort: 'asc', nulls: 'first' } },
        take: BATCH,
      });
      for (const account of due) await this.accounts.read(account);
    } catch (error) {
      this.logger.warn(`Tracking scan failed (${error instanceof Error ? error.message : 'unknown'})`);
    } finally {
      this.busy = false;
    }
  }
}
