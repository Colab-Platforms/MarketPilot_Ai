import { IdeasService } from './ideas.service';
import { planScopeOf } from './idea-scope';

const WORKSPACE = 'w1';
const BRAND = 'b1';
const PLAN = 'p1';
const DAY = '2027-01-11';

const prefill = { kind: 'post', brief: 'A brief long enough to be used', headline: null, design: null, format: 'portrait', productId: null };
const row = (id: string, position: number) => ({
  id,
  position,
  title: `title ${id}`,
  hook: `hook ${id}`,
  format: 'portrait',
  whyNow: { type: 'evergreen', label: 'Evergreen', signalId: null },
  prefill,
  status: 'new',
  productId: null,
});

function setup(batch: Record<string, unknown>) {
  const scanner = { queuePlanBatch: jest.fn(), queuePostBatch: jest.fn(), wake: jest.fn() };
  const tx = {
    ideaBatch: { findUnique: jest.fn().mockResolvedValue(batch) },
    dailyIdea: { findMany: jest.fn().mockResolvedValue([row('daily-1', 1)]) },
  };
  const prisma = { withTenant: (_w: string, work: (t: unknown) => unknown) => work(tx) };
  const profiles = { brandIdOf: jest.fn().mockResolvedValue(BRAND) };
  const service = new IdeasService(prisma as never, {} as never, profiles as never, scanner as never, { get: () => 3 } as never);
  return { service, scanner };
}

const batchRow = (overrides: Record<string, unknown>) => ({
  id: 'batch-1',
  workspaceId: WORKSPACE,
  brandId: BRAND,
  day: new Date(`${DAY}T00:00:00Z`),
  kind: 'post',
  scope: planScopeOf(PLAN),
  status: 'ready',
  attempts: 1,
  leaseUntil: null,
  finishedAt: new Date(),
  updatedAt: new Date(),
  message: null,
  inputs: {
    slots: [
      { position: 1, productId: null, choose: true, reusedIdeaId: 'daily-1' },
      { position: 2, productId: null, choose: true, reusedIdeaId: null },
    ],
  },
  ideas: [row('generated-2', 2)],
  ...overrides,
});

const slots = [
  { position: 1, productId: null, choose: true },
  { position: 2, productId: null, choose: true },
];

describe('a plan day that already exists keeps its reuse decisions', () => {
  it('answers from its batch and never reserves ideas again', async () => {
    const { service, scanner } = setup(batchRow({ status: 'queued', ideas: [] }));
    const state = await service.planPostBatch(WORKSPACE, PLAN, DAY, slots);
    expect(state.status).toBe('queued');
    expect(scanner.queuePlanBatch).not.toHaveBeenCalled();
  });

  it('lists the reused idea and the generated one in post order when the day is ready', async () => {
    const { service } = setup(batchRow({}));
    const state = await service.planPostBatch(WORKSPACE, PLAN, DAY, slots);
    expect(state.status).toBe('ready');
    expect(state.ideas.map((idea) => idea.id)).toEqual(['daily-1', 'generated-2']);
  });
});
