import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '@/config';
import { PrismaService } from '@/infra/prisma';

const CHECK_MS = 60 * 60_000;
const MAX_AGE_MS = 24 * 60 * 60_000;
const FETCH_TIMEOUT_MS = 10_000;
// A rate outside this band is a bad response, not a market move.
const SANE_RANGE = { min: 40, max: 250 } as const;

// Keeps one USD to INR row per day in the database. Every credit charge reads the newest row, so
// plans follow the rupee without a deploy. If the fetch fails the previous row stays in force.
@Injectable()
export class FxRateService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(FxRateService.name);
  private timer: NodeJS.Timeout | null = null;
  private cached: { rate: number; readAt: number } | null = null;

  constructor(
    private readonly prisma: PrismaService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  onApplicationBootstrap(): void {
    void this.refreshIfStale();
    this.timer = setInterval(() => void this.refreshIfStale(), CHECK_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  // The market rate in force. Cached for a minute so a burst of AI calls reads the database once.
  async current(): Promise<number> {
    if (this.cached && Date.now() - this.cached.readAt < 60_000) return this.cached.rate;
    const latest = await this.latestRow();
    const seed: number = this.config.get('FX_SEED_USD_INR', { infer: true });
    const rate: number = latest ? latest.rate : seed;
    this.cached = { rate, readAt: Date.now() };
    return rate;
  }

  async refreshIfStale(): Promise<void> {
    try {
      const latest = await this.latestRow();
      if (latest && Date.now() - latest.fetchedAt.getTime() < MAX_AGE_MS) return;
      const rate = await this.fetchRate();
      await this.prisma.fxRate.create({ data: { base: 'USD', quote: 'INR', rate, source: 'frankfurter' } });
      this.cached = null;
      this.logger.log(`USD to INR rate stored: ${rate}`);
    } catch (error) {
      this.logger.warn(`USD to INR refresh failed, keeping the previous rate (${error instanceof Error ? error.message : 'unknown'})`);
    }
  }

  private latestRow(): Promise<{ rate: number; fetchedAt: Date } | null> {
    return this.prisma.fxRate.findFirst({
      where: { base: 'USD', quote: 'INR' },
      orderBy: { fetchedAt: 'desc' },
      select: { rate: true, fetchedAt: true },
    });
  }

  private async fetchRate(): Promise<number> {
    const response = await fetch(this.config.get('FX_RATE_URL', { infer: true }), { signal: AbortSignal.timeout(FETCH_TIMEOUT_MS) });
    if (!response.ok) throw new Error(`rate source answered ${response.status}`);
    const body = (await response.json()) as { rates?: { INR?: unknown } };
    const rate = body.rates?.INR;
    if (typeof rate !== 'number' || rate < SANE_RANGE.min || rate > SANE_RANGE.max) throw new Error('rate source returned an unusable rate');
    return rate;
  }
}
