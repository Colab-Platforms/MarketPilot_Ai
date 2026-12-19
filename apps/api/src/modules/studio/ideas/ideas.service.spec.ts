import { IdeasService, batchRetryDelayMs } from './ideas.service';

const MAX = 3;
const DAY = '2027-01-04';
const PRODUCTS: string[] = [];

function setup(batch: Record<string, unknown> | null, updateCount = 1, reread: Record<string, unknown> | null = null) {
  const tx = {
    ideaBatch: {
      findUnique: jest.fn().mockResolvedValueOnce(batch).mockResolvedValue(reread ?? batch),
      updateMany: jest.fn().mockResolvedValue({ count: updateCount }),
    },
  };
  const prisma = { withTenant: (_w: string, work: (t: typeof tx) => unknown) => work(tx) } as never;
  const profiles = { brandIdOf: jest.fn().mockResolvedValue('b1') } as never;
  const scanner = { queuePostBatch: jest.fn(), wake: jest.fn() };
  const config = { get: jest.fn((key: string) => (key === 'IDEA_BATCH_MAX_ATTEMPTS' ? MAX : undefined)) } as never;
  const service = new IdeasService(prisma, {} as never, profiles, scanner as never, config);
  return { service, tx, scanner };
}

const MIN = 60_000;
const failedLongAgo = new Date(Date.now() - 10 * MIN);
const batch = (overrides: Record<string, unknown>) => ({
  id: 'batch-1', workspaceId: 'w1', brandId: 'b1', status: 'failed', attempts: 1, message: 'We could not write', ideas: [],
  finishedAt: failedLongAgo, updatedAt: failedLongAgo, leaseUntil: null, ...overrides,
});

describe('IdeasService.planBatch: retrying a failed batch', () => {
  it('retries a failed batch that still has attempts left, and only once', async () => {
    const { service, tx, scanner } = setup(batch({ attempts: 1 }));
    const state = await service.planBatch('w1', DAY, PRODUCTS);
    expect(tx.ideaBatch.updateMany).toHaveBeenCalledWith({
      where: { id: 'batch-1', status: 'failed', attempts: { lt: MAX } },
      data: expect.objectContaining({ status: 'queued', message: null }),
    });
    expect(state.status).toBe('queued');
    expect(scanner.wake).toHaveBeenCalledTimes(1);
  });

  it('reuses a batch that is already ready, without building it again', async () => {
    const ready = batch({ status: 'ready', attempts: 1, ideas: [] });
    const { service, tx, scanner } = setup(ready);
    const state = await service.planBatch('w1', DAY, PRODUCTS);
    expect(state.status).toBe('ready');
    expect(tx.ideaBatch.updateMany).not.toHaveBeenCalled();
    expect(scanner.queuePostBatch).not.toHaveBeenCalled();
  });

  it('after the attempts are used up, says so with a useful message and stops retrying', async () => {
    const { service, tx, scanner } = setup(batch({ attempts: MAX }));
    const state = await service.planBatch('w1', DAY, PRODUCTS);
    expect(state.status).toBe('failed');
    expect(state.message).toContain(`after ${MAX} tries`);
    expect(tx.ideaBatch.updateMany).not.toHaveBeenCalled();
    expect(scanner.wake).not.toHaveBeenCalled();
  });

  it('two requests for one failed batch queue it once: the loser sees the winner’s state', async () => {
    const { service, tx, scanner } = setup(batch({ attempts: 1 }), 0, batch({ status: 'queued', attempts: 1 }));
    const state = await service.planBatch('w1', DAY, PRODUCTS);
    expect(tx.ideaBatch.updateMany).toHaveBeenCalledTimes(1);
    expect(scanner.wake).not.toHaveBeenCalled();
    expect(state.status).toBe('queued');
  });

  it('a race where the batch became ready is answered with the ready batch, not queued again', async () => {
    const { service, tx } = setup(batch({ attempts: 1 }), 0, batch({ status: 'ready', attempts: 2, ideas: [] }));
    const state = await service.planBatch('w1', DAY, PRODUCTS);
    expect(tx.ideaBatch.updateMany).toHaveBeenCalledTimes(1);
    expect(state.status).toBe('ready');
  });

  it('a missing batch is queued once, and never duplicated', async () => {
    const { service, scanner } = setup(null);
    const state = await service.planBatch('w1', DAY, PRODUCTS);
    expect(state.status).toBe('queued');
    expect(scanner.queuePostBatch).toHaveBeenCalledTimes(1);
    expect(scanner.queuePostBatch).toHaveBeenCalledWith('w1', 'b1', DAY, PRODUCTS);
  });
});

describe('IdeasService.planBatch: backoff and crashed batches', () => {
  it('waits out the backoff before retrying a failed batch', async () => {
    const justFailed = new Date(Date.now() - 10_000);
    const { service, tx, scanner } = setup(batch({ attempts: 1, finishedAt: justFailed, updatedAt: justFailed }));
    const state = await service.planBatch('w1', DAY, PRODUCTS);
    expect(tx.ideaBatch.updateMany).not.toHaveBeenCalled();
    expect(scanner.wake).not.toHaveBeenCalled();
    expect(state.status).toBe('queued');
  });

  it('the delay doubles with each attempt and is capped', () => {
    expect([1, 2, 3, 4, 5].map(batchRetryDelayMs)).toEqual([60_000, 120_000, 240_000, 480_000, 900_000]);
    expect(batchRetryDelayMs(10)).toBe(900_000);
  });

  it('a crashed batch on its last attempt is reported as failed, not left running', async () => {
    const dead = batch({ status: 'running', attempts: MAX, leaseUntil: new Date(Date.now() - MIN), message: null });
    const { service } = setup(dead);
    const state = await service.planBatch('w1', DAY, PRODUCTS);
    expect(state.status).toBe('failed');
    expect(state.message).toContain(`after ${MAX} tries`);
  });

  it('a running batch with a live lease is reported as live', async () => {
    const working = batch({ status: 'running', attempts: 1, leaseUntil: new Date(Date.now() + MIN), updatedAt: new Date() });
    const { service } = setup(working);
    const state = await service.planBatch('w1', DAY, PRODUCTS);
    expect(state.status).toBe('running');
    expect(state.live).toBe(true);
  });
});
