import type { PrismaService, TenantTx } from '@/infra/prisma';
import type { CalendarReadService } from '@/modules/calendar';
import type { IdeasService, PlanIdea } from '@/modules/studio';
import { PlanFormatRegistry, type PlanFormatHandler } from './plan-format.registry';
import { PlanRunner } from './plan.runner';
import { PlanScanner } from './plan.scanner';

// The real scanner and runner, against an in-memory plan table. Each write is applied the way the
// database would apply it: a conditional update only changes rows whose current values match.

type Where = { id?: string; status?: string | { in: string[] }; leaseUntil?: Date | null };
type StoredItem = { id: string; planId: string; position: number; day: string; time: string; ideaId: string; format: string; platforms: string[]; status: string; message: string | null; productId?: string | null };
type StoredPlan = {
  id: string;
  workspaceId: string;
  brandId: string;
  requestedByUserId: string;
  status: string;
  leaseUntil: Date | null;
  config: unknown;
  period: string | null;
  fromDay: string | null;
  toDay: string | null;
  message: string | null;
  createdAt: Date;
  finishedAt: Date | null;
  items: StoredItem[];
};

const settings = {
  format: 'image',
  period: 'week',
  postsPerDay: 1,
  postingDays: [0],
  times: ['18:00'],
  productIds: [],
  platforms: ['instagram'],
};

const prefill = { kind: 'post', brief: 'A jar on a kitchen table', headline: null, design: null, format: 'portrait', productId: null };
const idea = (id: string): PlanIdea => ({ id, title: `title ${id}`, hook: 'hook', reason: 'reason', prefill, occasionDate: null }) as PlanIdea;

function newPlan(overrides: Partial<StoredPlan> = {}): StoredPlan {
  return {
    id: 'plan-1',
    workspaceId: 'w1',
    brandId: 'b1',
    requestedByUserId: 'u1',
    status: 'building',
    leaseUntil: null,
    config: settings,
    period: 'week',
    fromDay: '2027-01-04',
    toDay: '2027-01-10',
    message: null,
    createdAt: new Date(),
    finishedAt: null,
    items: [],
    ...overrides,
  };
}

function matches(plan: StoredPlan, where: Where): boolean {
  if (where.id !== undefined && plan.id !== where.id) return false;
  if (where.status !== undefined) {
    const allowed = typeof where.status === 'string' ? [where.status] : where.status.in;
    if (!allowed.includes(plan.status)) return false;
  }
  if ('leaseUntil' in where && (plan.leaseUntil?.getTime() ?? null) !== (where.leaseUntil?.getTime() ?? null)) return false;
  return true;
}

function createStore(initial: StoredPlan[]) {
  const plans = new Map(initial.map((plan) => [plan.id, plan]));
  const statusLog: string[] = [];
  const counters = { releases: 0 };
  const snapshot = (plan: StoredPlan): StoredPlan => ({ ...plan, items: plan.items.map((item) => ({ ...item })) });
  const tx = {
    postPlan: {
      findUniqueOrThrow: async ({ where }: { where: { id: string } }) => snapshot(plans.get(where.id)!),
      updateMany: async ({ where, data }: { where: Where; data: Partial<StoredPlan> }) => {
        const hit = [...plans.values()].filter((plan) => matches(plan, where));
        for (const plan of hit) {
          Object.assign(plan, data);
          statusLog.push(plan.status);
        }
        return { count: hit.length };
      },
    },
    postPlanItem: {
      createMany: async ({ data }: { data: Omit<StoredItem, 'id' | 'message'>[] }) => {
        data.forEach((row, index) => {
          const plan = plans.get(row.planId);
          plan?.items.push({ ...row, id: `item-${plan.items.length + index}`, message: null } as StoredItem);
        });
        return { count: data.length };
      },
    },
    membership: { findFirst: async () => ({ role: 'owner' }) },
    brand: { findUniqueOrThrow: async () => ({ timeZone: 'UTC' }) },
    $executeRaw: jest.fn(async () => {
      counters.releases += 1;
      return 0;
    }),
  };
  const prisma = {
    withTenant: (_workspaceId: string, work: (t: TenantTx) => unknown) => work(tx as unknown as TenantTx),
    postPlan: {
      findMany: async ({ where }: { where: { status: { in: string[] } } }) => {
        const now = Date.now();
        return [...plans.values()]
          .filter((plan) => where.status.in.includes(plan.status) && (!plan.leaseUntil || plan.leaseUntil.getTime() < now))
          .map((plan) => ({ id: plan.id, workspaceId: plan.workspaceId, status: plan.status, leaseUntil: plan.leaseUntil }));
      },
    },
    plannerSetting: { findMany: async () => [] },
  } as unknown as PrismaService;
  return { plans, statusLog, prisma, counters };
}

function batchReady() {
  return { status: 'ready', ideas: [idea('i1'), idea('i2')], message: null, live: false, touchedAt: null };
}

function setup(options: { plans: StoredPlan[]; planBatch?: (day: string) => Promise<unknown>; handler?: Partial<PlanFormatHandler> }) {
  const store = createStore(options.plans);
  const ideas = {
    planBatch: jest.fn(options.planBatch ?? (async (_day: string) => batchReady())),
    // A plan's own ideas: one per post, in post order, each already about that post's product.
    planPostBatch: jest.fn(async (_workspaceId: string, _planId: string, day: string, slots: { position: number; productId: string | null; choose?: boolean }[]) => ({
      status: 'ready',
      // In AI mode the model picks the product of each post; here it picks the first brand product for each.
      ideas: slots.map((slot) => ({ ...idea(`${day}-${slot.position}`), prefill: { ...prefill, productId: slot.choose ? 'ai-chosen' : slot.productId } })),
      message: null,
      live: false,
      touchedAt: null,
    })),
  };
  const calendar = { range: jest.fn(async () => ({ posts: [] })) };
  const handler: PlanFormatHandler = {
    format: 'image',
    start: jest.fn(async () => ({ status: 'making', generationId: 'g1' })),
    complete: jest.fn(async () => null),
    ...options.handler,
  } as PlanFormatHandler;
  const runner = new PlanRunner(store.prisma, ideas as unknown as IdeasService, calendar as unknown as CalendarReadService, new PlanFormatRegistry([handler]));
  const scanner = new PlanScanner(store.prisma, runner);
  const step = (scanner as unknown as { step: (id: string, workspaceId: string, heldUntil: Date | null, status: string) => Promise<void> }).step.bind(scanner);
  const tick = (scanner as unknown as { tick: () => Promise<void> }).tick.bind(scanner);
  return { store, ideas, handler, step, tick };
}

describe('Plan lifecycle: a new building plan reaches review', () => {
  it('a newly created building plan is claimed, prepared and moves to review', async () => {
    const { store, tick } = setup({ plans: [newPlan()] });
    await tick();
    const plan = store.plans.get('plan-1')!;
    expect(plan.status).toBe('review');
    expect(plan.message).toBeNull();
    expect(plan.items).toHaveLength(1);
    expect(plan.items[0]!.status).toBe('proposed');
  });

  it('the status never passes through running while the ideas are being gathered', async () => {
    const { store, tick } = setup({ plans: [newPlan()] });
    await tick();
    expect(store.statusLog).not.toContain('running');
  });

  it('a plan whose ideas are still being written keeps building and is picked up again later', async () => {
    let ready = false;
    const { store, ideas, tick } = setup({
      plans: [newPlan()],
      planBatch: async () => (ready ? batchReady() : { status: 'queued', ideas: [], message: null, live: true, touchedAt: new Date() }),
    });
    await tick();
    expect(store.plans.get('plan-1')!.status).toBe('building');
    ready = true;
    await tick();
    expect(store.plans.get('plan-1')!.status).toBe('review');
    expect(ideas.planBatch).toHaveBeenCalledTimes(2);
  });
});

describe('Plan lifecycle: concurrent workers', () => {
  it('a second worker that saw the same plan cannot run its step while the first holds the lease', async () => {
    let release!: () => void;
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    const { ideas, step } = setup({
      plans: [newPlan()],
      planBatch: async () => {
        await gate;
        return batchReady();
      },
    });
    const first = step('plan-1', 'w1', null, 'building');
    // The first worker has claimed the plan once it is preparing; only then does the second one look.
    while (ideas.planBatch.mock.calls.length === 0) await new Promise((resolve) => setImmediate(resolve));
    await step('plan-1', 'w1', null, 'building');
    expect(ideas.planBatch).toHaveBeenCalledTimes(1);
    release();
    await first;
  });
});

describe('Plan lifecycle: resuming a running plan', () => {
  it('a running plan continues: only waiting pictures are started and finished pictures are not made again', async () => {
    const items: StoredItem[] = [
      { id: 'a', planId: 'plan-1', position: 0, day: '2027-01-04', time: '18:00', ideaId: 'i1', format: 'image', platforms: ['instagram'], status: 'done', message: null },
      { id: 'b', planId: 'plan-1', position: 1, day: '2027-01-05', time: '18:00', ideaId: 'i2', format: 'image', platforms: ['instagram'], status: 'waiting', message: null },
    ];
    const { store, handler, tick } = setup({ plans: [newPlan({ status: 'running', items })] });
    await tick();
    expect(handler.start).toHaveBeenCalledTimes(1);
    expect((handler.start as jest.Mock).mock.calls[0]![0].item.id).toBe('b');
    expect(store.plans.get('plan-1')!.status).toBe('running');
  });

  it('a configured plan that reaches drafting with no pictures fails with a reason instead of silently', async () => {
    const { store, tick } = setup({ plans: [newPlan({ status: 'queued', items: [] })] });
    await tick();
    const plan = store.plans.get('plan-1')!;
    expect(plan.status).toBe('failed');
    expect(plan.message).toEqual(expect.any(String));
    expect(plan.message!.length).toBeGreaterThan(0);
  });

  it('a plan whose pictures all failed without a reason still says that it failed, with a message', async () => {
    const items: StoredItem[] = [
      { id: 'a', planId: 'plan-1', position: 0, day: '2027-01-04', time: '18:00', ideaId: 'i1', format: 'image', platforms: ['instagram'], status: 'failed', message: null },
    ];
    const { store, tick } = setup({ plans: [newPlan({ status: 'running', items })] });
    await tick();
    const plan = store.plans.get('plan-1')!;
    expect(plan.status).toBe('failed');
    expect(plan.message).toEqual(expect.any(String));
  });

  it('a plan whose idea batch failed shows the batch reason', async () => {
    const { store, tick } = setup({
      plans: [newPlan()],
      planBatch: async () => ({ status: 'failed', ideas: [], message: 'Ideas failed', live: false, touchedAt: null }),
    });
    await tick();
    const plan = store.plans.get('plan-1')!;
    expect(plan.status).toBe('failed');
    expect(plan.message).toBe('Ideas failed');
  });
});

describe('Plan lifecycle: the full configuration from the popup', () => {
  // Image posts, one week, 4 posts a day on Mon, Tue, Wed and Fri, at 09:00, 13:00, 18:00 and 20:00,
  // for Instagram and Facebook. Each day has its own four ideas, as the daily ideas job makes them.
  const fourPostSettings = {
    format: 'image',
    period: 'week',
    postsPerDay: 4,
    postingDays: [0, 1, 2, 4],
    times: ['09:00', '13:00', '18:00', '20:00'],
    productIds: [],
    platforms: ['instagram', 'facebook'],
  };
  const dayIdeas = (day: string) => ({
    status: 'ready',
    ideas: [1, 2, 3, 4].map((n) => idea(`${day}-${n}`)),
    message: null,
    live: false,
    touchedAt: null,
  });

  it('makes 16 proposed ideas, each on its own day and time, for both platforms', async () => {
    const { store, tick } = setup({
      plans: [newPlan({ config: fourPostSettings })],
      planBatch: async (day) => dayIdeas(day),
    });
    await tick();
    const plan = store.plans.get('plan-1')!;
    expect(plan.status).toBe('review');
    expect(plan.items).toHaveLength(16);
    const placed = plan.items.map((item) => `${item.day} ${item.time}`);
    expect(new Set(placed).size).toBe(16);
    expect([...new Set(plan.items.map((item) => item.day))]).toEqual(['2027-01-04', '2027-01-05', '2027-01-06', '2027-01-08']);
    expect([...new Set(plan.items.map((item) => item.time))]).toEqual(['09:00', '13:00', '18:00', '20:00']);
    expect(plan.items.every((item) => item.status === 'proposed')).toBe(true);
    expect(plan.items.every((item) => item.platforms.join(',') === 'instagram,facebook')).toBe(true);
  });
});

describe('Plan lifecycle: start dates and times that have passed', () => {
  // The brand is in UTC in these tests, and the clock is 09:30 on Monday 4 January 2027.
  beforeEach(() => jest.useFakeTimers({ now: new Date('2027-01-04T09:30:00Z') }));
  afterEach(() => jest.useRealTimers());

  const todayOnly = {
    period: 'week',
    postsPerDay: 2,
    postingDays: [0],
    times: ['09:00', '13:00'],
    productIds: [],
    platforms: ['instagram'],
    format: 'image',
  };

  it('prepares only the posting times still ahead today, and says which were skipped', async () => {
    const { store, tick } = setup({ plans: [newPlan({ config: todayOnly, fromDay: '2027-01-04', toDay: '2027-01-10' })] });
    await tick();
    const plan = store.plans.get('plan-1')!;
    expect(plan.status).toBe('review');
    expect(plan.items.map((item) => `${item.day} ${item.time}`)).toEqual(['2027-01-04 13:00']);
    expect(plan.message).toContain('already passed');
  });

  it('refuses a plan with no posting time left, with a reason', async () => {
    const { store, tick } = setup({ plans: [newPlan({ config: { ...todayOnly, postsPerDay: 1, times: ['09:00'], postingDays: [0] }, fromDay: '2027-01-04', toDay: '2027-01-04' })] });
    await tick();
    const plan = store.plans.get('plan-1')!;
    expect(plan.status).toBe('failed');
    expect(plan.message).toContain('No posting time is left');
  });
});

describe('Plan lifecycle: chosen posting dates reach the review', () => {
  it('posts land on exactly the chosen dates, one per date at the chosen time', async () => {
    const config = {
      format: 'image',
      period: 'week',
      postsPerDay: 1,
      postingDates: ['2027-01-04', '2027-01-06', '2027-01-09'],
      times: ['18:00'],
      productIds: [],
      platforms: ['instagram'],
    };
    const { store, tick } = setup({ plans: [newPlan({ config, fromDay: '2027-01-04', toDay: '2027-01-10' })] });
    await tick();
    const plan = store.plans.get('plan-1')!;
    expect(plan.status).toBe('review');
    expect(plan.items.map((item) => `${item.day} ${item.time}`)).toEqual(['2027-01-04 18:00', '2027-01-06 18:00', '2027-01-09 18:00']);
  });
});

describe('Plan lifecycle: a product for each post', () => {
  const A = '11111111-1111-4111-8111-111111111111';
  const B = '22222222-2222-4222-8222-222222222222';
  const config = {
    format: 'image',
    period: 'week',
    postsPerDay: 2,
    postingDates: ['2027-01-04', '2027-01-05'],
    times: ['09:00', '18:00'],
    productIds: [A, B],
    platforms: ['instagram', 'facebook'],
    assignments: [
      { day: '2027-01-04', time: '09:00', productId: A },
      { day: '2027-01-04', time: '18:00', productId: B },
      { day: '2027-01-05', time: '09:00', productId: null },
      { day: '2027-01-05', time: '18:00', productId: A },
    ],
  };

  it('each post keeps its own product, and gets its own idea', async () => {
    const { store, ideas, tick } = setup({ plans: [newPlan({ config, fromDay: '2027-01-04', toDay: '2027-01-10' })] });
    await tick();
    const plan = store.plans.get('plan-1')!;
    expect(plan.status).toBe('review');
    expect(plan.items.map((item) => `${item.day} ${item.time} ${item.productId ?? 'brand'}`)).toEqual([
      `2027-01-04 09:00 ${A}`,
      `2027-01-04 18:00 ${B}`,
      '2027-01-05 09:00 brand',
      `2027-01-05 18:00 ${A}`,
    ]);
    expect(new Set(plan.items.map((item) => item.ideaId)).size).toBe(4);
    expect(ideas.planPostBatch).toHaveBeenCalledWith('w1', 'plan-1', '2027-01-04', [
      { position: 1, productId: A, choose: false },
      { position: 2, productId: B, choose: false },
    ]);
  });

  it('a post’s product is kept as the post’s own, not taken from the idea it was given', async () => {
    const { store, tick } = setup({ plans: [newPlan({ config, fromDay: '2027-01-04', toDay: '2027-01-10' })] });
    await tick();
    expect(store.plans.get('plan-1')!.items[1]!.productId).toBe(B);
  });
});

describe('Plan lifecycle: a post keeps its product through drafting', () => {
  const A = '11111111-1111-4111-8111-111111111111';
  it('the picture and caption steps are given the post’s own product, and the post keeps it afterwards', async () => {
    const items: StoredItem[] = [
      { id: 'a', planId: 'plan-1', position: 0, day: '2027-01-04', time: '09:00', ideaId: 'i1', format: 'image', platforms: ['instagram'], status: 'waiting', message: null, productId: A },
    ];
    const config = { format: 'image', period: 'week', postsPerDay: 1, postingDates: ['2027-01-04'], times: ['09:00'], productIds: [A], platforms: ['instagram'], assignments: [{ day: '2027-01-04', time: '09:00', productId: A }] };
    const { store, handler, tick } = setup({ plans: [newPlan({ status: 'queued', config, items })] });
    await tick();
    expect((handler.start as jest.Mock).mock.calls[0]![0].item.productId).toBe(A);
    expect(store.plans.get('plan-1')!.items[0]!.productId).toBe(A);
  });
});

describe('Plan lifecycle: AI picks each post’s product', () => {
  it('each post is given the product the model chose, and no post keeps a placeholder', async () => {
    const config = { format: 'image', period: 'week', postsPerDay: 2, postingDates: ['2027-01-04'], times: ['09:00', '18:00'], productIds: [], platforms: ['instagram'], productMode: 'ai' };
    const { store, ideas, tick } = setup({ plans: [newPlan({ config, fromDay: '2027-01-04', toDay: '2027-01-10' })] });
    await tick();
    expect(ideas.planPostBatch).toHaveBeenCalledWith('w1', 'plan-1', '2027-01-04', [
      { position: 1, productId: null, choose: true },
      { position: 2, productId: null, choose: true },
    ]);
    expect(store.plans.get('plan-1')!.items.map((item) => item.productId)).toEqual(['ai-chosen', 'ai-chosen']);
  });
});

describe('Plan lifecycle: a plan that fails gives its reserved ideas back', () => {
  it('releases the plan’s claims when it closes as failed', async () => {
    const config = { format: 'image', period: 'week', postsPerDay: 1, postingDates: ['2027-01-04'], times: ['09:00'], productIds: [], platforms: ['instagram'], productMode: 'ai' };
    const items: StoredItem[] = [{ id: 'a', planId: 'plan-1', position: 0, day: '2027-01-04', time: '09:00', ideaId: 'i1', format: 'image', platforms: ['instagram'], status: 'failed', message: 'x' }];
    const { store, tick } = setup({ plans: [newPlan({ status: 'running', config, items })] });
    await tick();
    expect(store.plans.get('plan-1')!.status).toBe('failed');
    expect(store.counters.releases).toBeGreaterThan(0);
  });
});

