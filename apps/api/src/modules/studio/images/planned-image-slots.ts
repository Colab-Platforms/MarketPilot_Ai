import { ErrorCode } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import type { TenantTx } from '@/infra/prisma';

// Planned pictures a workspace may have in progress at once. The owner's own pictures keep their
// separate allowance (MAX_ACTIVE_PER_WORKSPACE), so one plan cannot block manual work.
export const PLANNED_IMAGE_CONCURRENCY = 2;
const ACTIVE = ['queued', 'running'] as const;

// Claims one planned slot for the transaction that is about to record a generation. The advisory lock
// serialises claims per workspace until that transaction ends, so two plans or two servers that both see
// a free slot cannot both take it. A generation that finishes or fails drops out of the count, which
// frees its slot.
export async function claimPlannedImageSlot(tx: TenantTx, workspaceId: string, keyPrefix: string, openSince: Date): Promise<void> {
  await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`${workspaceId}:planned-images`}))`;
  const open = await tx.studioGeneration.count({
    where: { workspaceId, status: { in: [...ACTIVE] }, createdAt: { gt: openSince }, idempotencyKey: { startsWith: keyPrefix } },
  });
  if (open >= PLANNED_IMAGE_CONCURRENCY) {
    throw new DomainError(ErrorCode.RateLimited, 'Planned pictures are already being made. The next one starts when a slot frees up', 429);
  }
}
