import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import { ErrorCode, type BillingSummary, type CreditEntry } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import type { Env } from '@/config';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import { append, hasEntry, readBalances, splitSpend } from './credit-ledger';
import { scheduledPostsSince } from './entitlement.service';
import { FxRateService } from './fx-rate.service';
import { planOf } from './plans';
import { creditsForCost } from './pricing';
import { SubscriptionService } from './subscription.service';

export interface SpendInput {
  workspaceId: string;
  // What the credits were spent on, for the history screen (chat, image, reel, ...).
  feature: string;
  costUsd: number;
  // One key per charge. Repeating it changes nothing, so a retried job cannot bill twice.
  key: string;
  referenceId?: string;
}

const MIN_CREDITS_TO_START = new Prisma.Decimal('0.000001');

// The only way credits move. Costs arrive in dollars, as the provider reported them, and are turned
// into credits with the rupee rate in force. Nothing here knows what an action "should" cost.
@Injectable()
export class CreditService {
  private readonly logger = new Logger(CreditService.name);
  private readonly creditValueInr: number;
  private readonly feeMultiplier: number;

  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionService,
    private readonly fx: FxRateService,
    config: ConfigService<Env, true>,
  ) {
    this.creditValueInr = config.get('CREDIT_VALUE_INR', { infer: true });
    this.feeMultiplier = config.get('PROVIDER_FEE_MULTIPLIER', { infer: true });
  }

  // Called before work that costs money. Small work only needs "any credits left" (one call may overshoot);
  // big work passes its estimated cost so a nearly empty balance cannot start a reel.
  async assertCanSpend(workspaceId: string, estimatedCostUsd = 0): Promise<void> {
    const needed = Prisma.Decimal.max(MIN_CREDITS_TO_START, await this.toCredits(estimatedCostUsd));
    const left = await this.prisma.withTenant(workspaceId, async (tx) => {
      await this.subscriptions.current(tx, workspaceId);
      const b = await readBalances(tx, workspaceId);
      return b.plan.plus(b.topup);
    });
    if (left.lt(needed)) {
      throw new DomainError(ErrorCode.InsufficientCredits, 'You are out of credits. Top up or upgrade your plan to continue', 402);
    }
  }

  // Charges what a finished call really cost. Returns the credits taken.
  async spend(input: SpendInput): Promise<number> {
    const credits = await this.toCredits(input.costUsd);
    if (credits.isZero()) return 0;
    await this.prisma.withTenant(input.workspaceId, (tx) => this.spendIn(tx, input, credits));
    return credits.toNumber();
  }

  // For work that already happened: a billing fault must never undo or hide the user's result, so it is logged.
  async meter(input: SpendInput): Promise<void> {
    try {
      await this.spend(input);
    } catch (error) {
      this.logger.error(`Could not charge ${input.feature} for workspace ${input.workspaceId} (${error instanceof Error ? error.message : 'unknown'})`);
    }
  }

  // Holds an estimate before a long job (a reel). Settle with the real cost when it finishes.
  async reserve(input: SpendInput): Promise<void> {
    await this.assertCanSpend(input.workspaceId);
    await this.spend({ ...input, key: `${input.key}:reserve`, referenceId: input.referenceId ?? input.key });
  }

  // Replaces a reservation with the real cost: gives back what was not used, or charges the difference.
  async settle(input: SpendInput): Promise<void> {
    const actual = await this.toCredits(input.costUsd);
    await this.prisma.withTenant(input.workspaceId, async (tx) => {
      await this.subscriptions.current(tx, input.workspaceId);
      if (await hasEntry(tx, input.workspaceId, `${input.key}:settled`)) return;
      const held = await tx.creditLedgerEntry.findMany({
        where: { workspaceId: input.workspaceId, idempotencyKey: { startsWith: `${input.key}:reserve` } },
      });
      const reserved = held.reduce((sum, e) => sum.plus(e.delta.negated()), new Prisma.Decimal(0));
      const diff = reserved.minus(actual);
      if (diff.gt(0)) await this.give(tx, input, diff, held);
      if (diff.lt(0)) await this.spendIn(tx, { ...input, key: `${input.key}:extra` }, diff.negated());
      await append(tx, input.workspaceId, { bucket: 'plan', kind: 'adjust', delta: new Prisma.Decimal(0), idempotencyKey: `${input.key}:settled` });
    });
  }

  // A job that failed: everything held for it goes back.
  async release(workspaceId: string, key: string): Promise<void> {
    await this.settle({ workspaceId, feature: 'release', costUsd: 0, key });
  }

  async summary(workspaceId: string): Promise<BillingSummary> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const sub = await this.subscriptions.current(tx, workspaceId);
      const b = await readBalances(tx, workspaceId);
      const posts = await scheduledPostsSince(tx, workspaceId, sub.periodStart);
      return {
        plan: planOf(sub.planCode),
        periodStart: sub.periodStart.toISOString(),
        periodEnd: sub.periodEnd.toISOString(),
        credits: { plan: b.plan.toNumber(), topup: b.topup.toNumber(), total: b.plan.plus(b.topup).toNumber() },
        scheduledPostsUsed: posts,
      };
    });
  }

  async history(workspaceId: string, limit = 50): Promise<CreditEntry[]> {
    const rows = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.creditLedgerEntry.findMany({
        where: { workspaceId, NOT: { delta: 0 } },
        orderBy: { createdAt: 'desc' },
        take: limit,
      }),
    );
    return rows.map((r) => ({ id: r.id, kind: r.kind, feature: r.feature, delta: r.delta.toNumber(), createdAt: r.createdAt.toISOString() }));
  }

  private async toCredits(costUsd: number): Promise<Prisma.Decimal> {
    const usdInr = await this.fx.current();
    return new Prisma.Decimal(
      creditsForCost({ costUsd, usdInr, providerFeeMultiplier: this.feeMultiplier, creditValueInr: this.creditValueInr }),
    );
  }

  private async spendIn(tx: TenantTx, input: SpendInput, credits: Prisma.Decimal): Promise<void> {
    await this.subscriptions.current(tx, input.workspaceId);
    if (await hasEntry(tx, input.workspaceId, `${input.key}:plan`) || (await hasEntry(tx, input.workspaceId, `${input.key}:topup`))) return;
    const usdInr = await this.fx.current();
    for (const part of splitSpend(await readBalances(tx, input.workspaceId), credits)) {
      await append(tx, input.workspaceId, {
        bucket: part.bucket,
        kind: 'spend',
        delta: part.amount.negated(),
        idempotencyKey: `${input.key}:${part.bucket}`,
        feature: input.feature,
        costUsd: input.costUsd,
        usdInr,
        referenceId: input.referenceId,
      });
    }
  }

  // Puts credits back into the buckets a reservation came from, latest first.
  private async give(
    tx: TenantTx,
    input: SpendInput,
    amount: Prisma.Decimal,
    held: Array<{ bucket: 'plan' | 'topup'; delta: Prisma.Decimal; idempotencyKey: string }>,
  ): Promise<void> {
    let left = amount;
    for (const entry of [...held].reverse()) {
      const back = Prisma.Decimal.min(left, entry.delta.negated());
      if (back.lte(0)) continue;
      await append(tx, input.workspaceId, {
        bucket: entry.bucket,
        kind: 'release',
        delta: back,
        idempotencyKey: `${input.key}:release:${entry.bucket}`,
        feature: input.feature,
        referenceId: input.key,
      });
      left = left.minus(back);
    }
  }
}
