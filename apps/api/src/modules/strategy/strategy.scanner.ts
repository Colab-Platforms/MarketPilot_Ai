import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { AiService } from '@/modules/ai';
import { StrategyStore } from '@/modules/memory';
import { StrategyRunner } from './strategy.runner';

const TICK_MS = 30_000;
// Longer than two model calls, so a held draft is only taken over when its holder died.
const LEASE_MS = 8 * 60_000;
const MAX_ATTEMPTS = 2;
const ABANDONED = 'We could not build your strategy. Try again.';

// Picks up strategies waiting to be written, claimed with a lease like daily idea batches.
@Injectable()
export class StrategyScanner implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(StrategyScanner.name);
  private timer: NodeJS.Timeout | null = null;
  private busy = false;

  constructor(
    private readonly ai: AiService,
    private readonly store: StrategyStore,
    private readonly runner: StrategyRunner,
  ) {}

  onApplicationBootstrap(): void {
    if (!this.ai.available) return;
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  wake(): void {
    if (this.ai.available) void this.tick();
  }

  private async tick(): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      await this.store.failAbandoned(MAX_ATTEMPTS, ABANDONED);
      for (let row = await this.store.claim(MAX_ATTEMPTS, LEASE_MS); row; row = await this.store.claim(MAX_ATTEMPTS, LEASE_MS)) {
        await this.runner.run(row);
      }
    } catch (error) {
      this.logger.warn(`Strategy scan failed (${error instanceof Error ? error.message : 'unknown'})`);
    } finally {
      this.busy = false;
    }
  }
}
