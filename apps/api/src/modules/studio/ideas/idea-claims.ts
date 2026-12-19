import type { TenantTx } from '@/infra/prisma';
import { ALL_PRODUCTS_SCOPE } from './idea-scope';

// Plans that still own their claims. Any other plan's claims are free to recover.
const OPEN_PLAN_STATUSES = ['building', 'review', 'queued', 'running'] as const;
// Only ideas made this recently are reused: older ideas have had their moment or are no longer fresh.
export const REUSE_WINDOW_DAYS = 7;

export interface ReusableIdea {
  id: string;
  productId: string | null;
}

// Claims one idea for one plan. A claim is conditional: it succeeds only while the idea is still new and
// unclaimed, so two plans cannot both take it. A claim is not a use; status and usedAt are left alone.
export async function claimIdea(tx: TenantTx, planId: string, ideaId: string): Promise<boolean> {
  const rows = await tx.$queryRaw<{ id: string }[]>`
    UPDATE "daily_idea"
    SET "claimed_by_plan_id" = ${planId}::uuid
    WHERE "id" = ${ideaId}::uuid AND "status" = 'new' AND "claimed_by_plan_id" IS NULL
    RETURNING "id"`;
  return rows.length === 1;
}

// Gives back the plan's claims on unused ideas. Only ideas this plan holds are touched: an idea another plan
// holds, or one that has been used or dismissed, is never released here.
export async function releaseClaims(tx: TenantTx, planId: string, ideaIds?: readonly string[]): Promise<number> {
  if (ideaIds && ideaIds.length === 0) return 0;
  return ideaIds
    ? tx.$executeRaw`
        UPDATE "daily_idea" SET "claimed_by_plan_id" = NULL
        WHERE "claimed_by_plan_id" = ${planId}::uuid AND "status" = 'new' AND "id" = ANY(${[...ideaIds]}::uuid[])`
    : tx.$executeRaw`
        UPDATE "daily_idea" SET "claimed_by_plan_id" = NULL
        WHERE "claimed_by_plan_id" = ${planId}::uuid AND "status" = 'new'`;
}

// Claims held by plans that are no longer open are free again. Safe to run at any time: a claim is only
// freed when its plan is closed, so an active plan's claim is never taken away.
export async function recoverStaleClaims(tx: TenantTx): Promise<number> {
  const held = await tx.dailyIdea.findMany({
    where: { claimedByPlanId: { not: null }, status: 'new' },
    select: { claimedByPlanId: true },
    distinct: ['claimedByPlanId'],
  });
  const planIds = held.flatMap((row) => (row.claimedByPlanId ? [row.claimedByPlanId] : []));
  if (planIds.length === 0) return 0;
  const open = await tx.postPlan.findMany({ where: { id: { in: planIds }, status: { in: [...OPEN_PLAN_STATUSES] } }, select: { id: true } });
  const openIds = new Set(open.map((plan) => plan.id));
  const stale = planIds.filter((id) => !openIds.has(id));
  if (stale.length === 0) return 0;
  const { count } = await tx.dailyIdea.updateMany({ where: { claimedByPlanId: { in: stale }, status: 'new' }, data: { claimedByPlanId: null } });
  return count;
}

// Unused, recent, evergreen, brand-wide post ideas of this brand, newest first, whose product is still valid.
// Time-bound ideas (occasions, seasons, trends, competitors) are excluded: they go stale.
export async function reusableCandidates(tx: TenantTx, brandId: string, now: Date): Promise<ReusableIdea[]> {
  const since = new Date(now.getTime() - REUSE_WINDOW_DAYS * 24 * 60 * 60 * 1000);
  const [products, services] = await Promise.all([
    tx.brandProduct.findMany({ where: { brandId, status: { not: 'rejected' } }, select: { id: true } }),
    tx.brandService.findMany({ where: { brandId, status: { not: 'rejected' } }, select: { id: true } }),
  ]);
  const valid = new Set([...products, ...services].map((row) => row.id));
  const rows = await tx.dailyIdea.findMany({
    where: {
      status: 'new',
      claimedByPlanId: null,
      createdAt: { gte: since },
      whyNow: { path: ['type'], equals: 'evergreen' },
      batch: { brandId, kind: 'post', scope: ALL_PRODUCTS_SCOPE },
    },
    select: { id: true, productId: true },
    orderBy: { createdAt: 'desc' },
  });
  return rows
    .filter((row) => row.productId === null || valid.has(row.productId))
    .map((row) => ({ id: row.id, productId: row.productId }));
}
