import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { LIVE_BRAND } from '@/common';
import type { Env } from '@/config';
import { PrismaService } from '@/infra/prisma';
import { MetricsService, type DueTarget } from './metrics.service';

const TICK_MS = 15 * 60_000;
const HOUR_MS = 3_600_000;
const FRESH_AGE_MS = 2 * 24 * HOUR_MS;
const TRACK_FOR_MS = 30 * 24 * HOUR_MS;
const FRESH_EVERY_MS = HOUR_MS;
const SETTLED_EVERY_MS = 12 * HOUR_MS;
const BATCH = 25;

// Young posts change fast, so they refresh hourly; older ones twice a day; after 30 days they stop.
// Runs with the same switch as publishing because both talk to real accounts.
@Injectable()
export class MetricsScanner implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(MetricsScanner.name);
  private readonly enabled: boolean;
  private timer: NodeJS.Timeout | null = null;
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly metrics: MetricsService,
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
      for (const target of await this.due()) await this.metrics.refresh(target);
    } catch (error) {
      this.logger.warn(`Metrics scan failed (${error instanceof Error ? error.message : 'unknown'})`);
    } finally {
      this.busy = false;
    }
  }

  // The connection role bypasses RLS for this cross-workspace read; writes use withTenant.
  private async due(): Promise<DueTarget[]> {
    const now = Date.now();
    const rows = await this.prisma.postTarget.findMany({
      where: { status: 'published', platformPostId: { not: null }, publishedAt: { gte: new Date(now - TRACK_FOR_MS) }, post: { brand: LIVE_BRAND } },
      select: {
        id: true,
        workspaceId: true,
        platform: true,
        platformPostId: true,
        publishedAt: true,
        post: { select: { brandId: true } },
        metric: { select: { fetchedAt: true } },
      },
      orderBy: { publishedAt: 'desc' },
      take: 500,
    });
    return rows
      .filter((row) => {
        if (!row.metric) return true;
        const young = row.publishedAt !== null && now - row.publishedAt.getTime() < FRESH_AGE_MS;
        return now - row.metric.fetchedAt.getTime() >= (young ? FRESH_EVERY_MS : SETTLED_EVERY_MS);
      })
      .slice(0, BATCH)
      .flatMap((row) => (row.platformPostId ? [{ ...row, platformPostId: row.platformPostId }] : []));
  }
}
