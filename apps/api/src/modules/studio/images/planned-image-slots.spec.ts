import { ErrorCode } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import type { TenantTx } from '@/infra/prisma';
import { PLANNED_IMAGE_CONCURRENCY, claimPlannedImageSlot } from './planned-image-slots';

const PREFIX = 'plan:';
const since = new Date(Date.now() - 10 * 60_000);

// A transaction whose open-generation count is read from a queue, so a test can show what happens
// when the count changes between two claims.
function txWithCounts(counts: number[]) {
  const lockCalls: unknown[][] = [];
  const countCalls: { where: Record<string, unknown> }[] = [];
  const queue = [...counts];
  const tx = {
    $executeRaw: jest.fn(async (strings: TemplateStringsArray, ...values: unknown[]) => {
      lockCalls.push(values);
      return 0;
    }),
    studioGeneration: {
      count: jest.fn(async (args: { where: Record<string, unknown> }) => {
        countCalls.push(args);
        return queue.length > 1 ? queue.shift()! : queue[0]!;
      }),
    },
  };
  return { tx: tx as unknown as TenantTx, lockCalls, countCalls };
}

describe('claimPlannedImageSlot', () => {
  it('allows two planned pictures at once and refuses a third', async () => {
    expect(PLANNED_IMAGE_CONCURRENCY).toBe(2);
    const open = txWithCounts([0]);
    await expect(claimPlannedImageSlot(open.tx, 'w1', PREFIX, since)).resolves.toBeUndefined();

    const full = txWithCounts([2]);
    await expect(claimPlannedImageSlot(full.tx, 'w1', PREFIX, since)).rejects.toEqual(
      expect.objectContaining({ code: ErrorCode.RateLimited, status: 429 }),
    );
  });

  it('counts only this workspace’s open planned generations, inside the stale window', async () => {
    const { tx, countCalls } = txWithCounts([0]);
    await claimPlannedImageSlot(tx, 'w1', PREFIX, since);
    expect(countCalls[0]?.where).toEqual({
      workspaceId: 'w1',
      status: { in: ['queued', 'running'] },
      createdAt: { gt: since },
      idempotencyKey: { startsWith: PREFIX },
    });
  });

  it('takes the lock per workspace, so different workspaces do not wait on each other', async () => {
    const one = txWithCounts([0]);
    const two = txWithCounts([0]);
    await claimPlannedImageSlot(one.tx, 'w1', PREFIX, since);
    await claimPlannedImageSlot(two.tx, 'w2', PREFIX, since);
    expect(one.lockCalls[0]).not.toEqual(two.lockCalls[0]);
    expect(String(one.lockCalls[0]?.[0])).toContain('w1');
    expect(String(two.lockCalls[0]?.[0])).toContain('w2');
  });

  it('frees a slot when a planned generation fails: the next claim goes through', async () => {
    // Two open when the first claim runs; one of them fails, so the second claim sees one open.
    const { tx } = txWithCounts([2, 1]);
    await expect(claimPlannedImageSlot(tx, 'w1', PREFIX, since)).rejects.toBeInstanceOf(DomainError);
    await expect(claimPlannedImageSlot(tx, 'w1', PREFIX, since)).resolves.toBeUndefined();
  });

  it('never counts the owner’s own pictures against the planned allowance', async () => {
    const { tx, countCalls } = txWithCounts([0]);
    await claimPlannedImageSlot(tx, 'w1', PREFIX, since);
    expect(countCalls[0]?.where.idempotencyKey).toEqual({ startsWith: PREFIX });
  });
});
