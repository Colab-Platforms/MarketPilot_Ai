import { Prisma } from '@prisma/client';
import type { CreditBucket, CreditEntryKind } from '@prisma/client';
import type { TenantTx } from '@/infra/prisma';

const ZERO = new Prisma.Decimal(0);

export interface Balances {
  plan: Prisma.Decimal;
  topup: Prisma.Decimal;
}

export interface NewEntry {
  bucket: CreditBucket;
  kind: CreditEntryKind;
  delta: Prisma.Decimal;
  idempotencyKey: string;
  feature?: string;
  costUsd?: number;
  usdInr?: number;
  referenceId?: string;
}

// Serialises every balance change in one workspace, so two spends cannot both see the same balance.
export async function lockWorkspaceCredits(tx: TenantTx, workspaceId: string): Promise<void> {
  await tx.$queryRaw`SELECT workspace_id FROM subscription WHERE workspace_id = ${workspaceId}::uuid FOR UPDATE`;
}

export async function readBalances(tx: TenantTx, workspaceId: string): Promise<Balances> {
  const rows = await tx.creditLedgerEntry.groupBy({ by: ['bucket'], where: { workspaceId }, _sum: { delta: true } });
  const sum = (bucket: CreditBucket) => rows.find((r) => r.bucket === bucket)?._sum.delta ?? ZERO;
  return { plan: sum('plan'), topup: sum('topup') };
}

export async function append(tx: TenantTx, workspaceId: string, entry: NewEntry): Promise<void> {
  await tx.creditLedgerEntry.create({ data: { workspaceId, ...entry } });
}

export async function hasEntry(tx: TenantTx, workspaceId: string, idempotencyKey: string): Promise<boolean> {
  const found = await tx.creditLedgerEntry.findUnique({
    where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey } },
    select: { id: true },
  });
  return found !== null;
}

// Plan credits go first because they expire; bought credits last. Whatever neither bucket covers (the
// last call of a run may cost more than was left) is taken from the plan bucket and shows as a debt.
export function splitSpend(balances: Balances, credits: Prisma.Decimal): Array<{ bucket: CreditBucket; amount: Prisma.Decimal }> {
  const fromPlan = Prisma.Decimal.min(credits, Prisma.Decimal.max(balances.plan, ZERO));
  const fromTopup = Prisma.Decimal.min(credits.minus(fromPlan), Prisma.Decimal.max(balances.topup, ZERO));
  const debt = credits.minus(fromPlan).minus(fromTopup);
  const parts = [
    { bucket: 'plan' as const, amount: fromPlan.plus(debt) },
    { bucket: 'topup' as const, amount: fromTopup },
  ];
  return parts.filter((p) => p.amount.gt(ZERO));
}
