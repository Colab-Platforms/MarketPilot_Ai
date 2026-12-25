import { Injectable } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import type { PaidPlanCode } from '@marketpilot/contracts';
import type { TenantTx } from '@/infra/prisma';
import { append, lockWorkspaceCredits, readBalances } from './credit-ledger';
import { PERIOD_DAYS, PLANS, isPaidPlan, planOf } from './plans';

const DAY_MS = 24 * 60 * 60_000;

export interface CurrentSubscription {
  planCode: string;
  periodStart: Date;
  periodEnd: Date;
}

// Plans are paid one month at a time. There is no scheduler: the first request after a period ends
// moves the workspace on (paid plans lapse to free, free plans get next month's credits).
@Injectable()
export class SubscriptionService {
  // Locks the workspace's credits and returns its subscription up to date. Call this first in any
  // transaction that changes a balance.
  async current(tx: TenantTx, workspaceId: string, now = new Date()): Promise<CurrentSubscription> {
    await this.ensureRow(tx, workspaceId);
    await lockWorkspaceCredits(tx, workspaceId);
    const row = await tx.subscription.findUniqueOrThrow({ where: { workspaceId } });
    if (row.periodEnd > now) return row;
    return this.rollOver(tx, workspaceId, row.planCode, now);
  }

  // Called when a plan payment is confirmed. Renewing the same plan adds a month to the end of the
  // current period; switching starts a fresh month today. Unused plan credits are kept either way.
  async activatePaidPlan(tx: TenantTx, workspaceId: string, plan: PaidPlanCode, orderId: string, now = new Date()): Promise<{ periodStart: Date; periodEnd: Date }> {
    const sub = await this.current(tx, workspaceId, now);
    const renewing = sub.planCode === plan && sub.periodEnd > now;
    const periodStart = renewing ? sub.periodEnd : now;
    const periodEnd = new Date(periodStart.getTime() + PERIOD_DAYS * DAY_MS);
    await tx.subscription.update({ where: { workspaceId }, data: { planCode: plan, periodStart, periodEnd } });
    await tx.workspace.update({ where: { id: workspaceId }, data: { plan } });
    await append(tx, workspaceId, {
      bucket: 'plan',
      kind: 'grant',
      delta: new Prisma.Decimal(PLANS[plan].entitlements.monthlyCredits),
      idempotencyKey: `plan-payment:${orderId}`,
      referenceId: orderId,
    });
    return { periodStart, periodEnd };
  }

  async addTopup(tx: TenantTx, workspaceId: string, credits: number, orderId: string): Promise<void> {
    await this.current(tx, workspaceId);
    await append(tx, workspaceId, {
      bucket: 'topup',
      kind: 'topup',
      delta: new Prisma.Decimal(credits),
      idempotencyKey: `topup-payment:${orderId}`,
      referenceId: orderId,
    });
  }

  private async ensureRow(tx: TenantTx, workspaceId: string): Promise<void> {
    await tx.subscription.createMany({
      data: [{ workspaceId, planCode: 'free', periodStart: new Date(0), periodEnd: new Date(0) }],
      skipDuplicates: true,
    });
  }

  private async rollOver(tx: TenantTx, workspaceId: string, previousPlan: string, now: Date): Promise<CurrentSubscription> {
    const planCode = isPaidPlan(previousPlan) ? 'free' : previousPlan;
    const next = { planCode, periodStart: now, periodEnd: new Date(now.getTime() + PERIOD_DAYS * DAY_MS) };
    const balances = await readBalances(tx, workspaceId);
    const stamp = now.toISOString();
    if (balances.plan.gt(0)) {
      await append(tx, workspaceId, { bucket: 'plan', kind: 'expire', delta: balances.plan.negated(), idempotencyKey: `expire:${stamp}` });
    }
    await tx.subscription.update({ where: { workspaceId }, data: next });
    await tx.workspace.update({ where: { id: workspaceId }, data: { plan: planCode } });
    const monthly = planOf(planCode).entitlements.monthlyCredits;
    if (monthly > 0) {
      await append(tx, workspaceId, { bucket: 'plan', kind: 'grant', delta: new Prisma.Decimal(monthly), idempotencyKey: `grant:${stamp}` });
    }
    return next;
  }
}
