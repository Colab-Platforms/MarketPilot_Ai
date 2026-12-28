import { IdeaScanner } from './idea.scanner';
import { reusableCandidates, recoverStaleClaims, REUSE_WINDOW_DAYS } from './idea-claims';
import type { TenantTx } from '@/infra/prisma';

const NOW = new Date('2027-01-10T00:00:00Z');
const BRAND = 'b1';
const PLAN = 'p1';

const raw = (tx: TenantTx) => (tx.$queryRaw as unknown as jest.Mock);

function txWith(overrides: Record<string, unknown> = {}) {
  return {
    brandProduct: { findMany: jest.fn().mockResolvedValue([{ id: 'prod-1' }]) },
    brandService: { findMany: jest.fn().mockResolvedValue([]) },
    dailyIdea: { findMany: jest.fn().mockResolvedValue([]), updateMany: jest.fn().mockResolvedValue({ count: 0 }) },
    postPlan: { findMany: jest.fn().mockResolvedValue([]) },
    ideaBatch: { create: jest.fn().mockResolvedValue({ id: 'new-batch' }) },
    $queryRaw: jest.fn().mockResolvedValue([]),
    $executeRaw: jest.fn().mockResolvedValue(0),
    ...overrides,
  } as unknown as TenantTx & Record<string, jest.Mock>;
}

describe('reusable ideas: which unused ideas can be reused', () => {
  it('looks only at unused, unclaimed, evergreen, recent, brand-wide post ideas of this brand', async () => {
    const tx = txWith();
    await reusableCandidates(tx, BRAND, NOW);
    const where = (tx.dailyIdea as unknown as { findMany: jest.Mock }).findMany.mock.calls[0]![0].where;
    expect(where).toEqual(
      expect.objectContaining({
        status: 'new',
        claimedByPlanId: null,
        createdAt: { gte: new Date(NOW.getTime() - REUSE_WINDOW_DAYS * 86_400_000) },
        whyNow: { path: ['type'], equals: 'evergreen' },
        batch: expect.objectContaining({ brandId: BRAND, kind: 'post', scope: 'all' }),
      }),
    );
  });

  it('keeps the window at seven days', () => {
    expect(REUSE_WINDOW_DAYS).toBe(7);
  });

  it('drops an idea whose product was rejected or removed from the catalogue', async () => {
    const tx = txWith({
      dailyIdea: {
        findMany: jest.fn().mockResolvedValue([
          { id: 'good', productId: 'prod-1' },
          { id: 'gone', productId: 'prod-removed' },
          { id: 'brand', productId: null },
        ]),
      },
    });
    expect((await reusableCandidates(tx, BRAND, NOW)).map((c) => c.id)).toEqual(['good', 'brand']);
  });
});

describe('stale claims: a closed plan’s claims are free again', () => {
  it('frees claims held by plans that are no longer open, and keeps the open ones', async () => {
    const tx = txWith({
      dailyIdea: {
        findMany: jest.fn().mockResolvedValue([{ claimedByPlanId: 'open-plan' }, { claimedByPlanId: 'closed-plan' }]),
        updateMany: jest.fn().mockResolvedValue({ count: 1 }),
      },
      postPlan: { findMany: jest.fn().mockResolvedValue([{ id: 'open-plan' }]) },
    });
    await recoverStaleClaims(tx);
    const update = (tx.dailyIdea as unknown as { updateMany: jest.Mock }).updateMany.mock.calls[0]![0];
    expect(update).toEqual({ where: { claimedByPlanId: { in: ['closed-plan'] }, status: 'new' }, data: { claimedByPlanId: null } });
  });
});

describe('reserving ideas for a plan day', () => {
  const scanner = (tx: TenantTx) => {
    const prisma = { withTenant: (_w: string, work: (t: TenantTx) => unknown) => work(tx) };
    const entitlements = { mayQueueIdeas: async () => true };
    return new IdeaScanner(prisma as never, {} as never, {} as never, entitlements as never, { get: () => 3 } as never);
  };
  const slots = (count: number) =>
    Array.from({ length: count }, (_, i) => ({ position: i + 1, productId: null, choose: true }));
  const candidates = (...ids: string[]) => ids.map((id) => ({ id, productId: null }));

  it('reuses what it can and leaves only the missing posts to generate', async () => {
    const tx = txWith({
      dailyIdea: { findMany: jest.fn().mockResolvedValue([{ id: 'a', productId: null }, { id: 'b', productId: null }]), updateMany: jest.fn() },
    });
    raw(tx).mockResolvedValueOnce([{ id: 'a' }]).mockResolvedValueOnce([{ id: 'b' }]);
    await scanner(tx).queuePlanBatch('w1', BRAND, PLAN, '2027-01-11', slots(4));
    const data = (tx.ideaBatch as unknown as { create: jest.Mock }).create.mock.calls[0]![0].data;
    expect(data.status).toBe('queued');
    expect(data.inputs.slots.map((s: { reusedIdeaId: string | null }) => s.reusedIdeaId)).toEqual(['a', 'b', null, null]);
  });

  it('marks the day ready when every post reuses an idea, with no generation left', async () => {
    const tx = txWith({ dailyIdea: { findMany: jest.fn().mockResolvedValue(candidates('a', 'b')), updateMany: jest.fn() } });
    raw(tx).mockResolvedValueOnce([{ id: 'a' }]).mockResolvedValueOnce([{ id: 'b' }]);
    await scanner(tx).queuePlanBatch('w1', BRAND, PLAN, '2027-01-11', slots(2));
    const data = (tx.ideaBatch as unknown as { create: jest.Mock }).create.mock.calls[0]![0].data;
    expect(data.status).toBe('ready');
    expect(data.finishedAt).toBeInstanceOf(Date);
  });

  it('skips an idea another plan has just taken, and takes the next one', async () => {
    const tx = txWith({ dailyIdea: { findMany: jest.fn().mockResolvedValue(candidates('taken', 'free')), updateMany: jest.fn() } });
    raw(tx).mockResolvedValueOnce([]).mockResolvedValueOnce([{ id: 'free' }]);
    await scanner(tx).queuePlanBatch('w1', BRAND, PLAN, '2027-01-11', slots(1));
    const data = (tx.ideaBatch as unknown as { create: jest.Mock }).create.mock.calls[0]![0].data;
    expect(data.inputs.slots[0].reusedIdeaId).toBe('free');
  });

  it('a manual-mode day claims nothing', async () => {
    const tx = txWith();
    const manual = [{ position: 1, productId: 'prod-1', choose: false }];
    await scanner(tx).queuePlanBatch('w1', BRAND, PLAN, '2027-01-11', manual);
    expect(tx.$queryRaw).not.toHaveBeenCalled();
    expect((tx.dailyIdea as unknown as { findMany: jest.Mock }).findMany).not.toHaveBeenCalled();
  });
});
