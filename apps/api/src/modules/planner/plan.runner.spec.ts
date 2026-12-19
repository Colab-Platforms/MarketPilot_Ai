import { DomainError } from '@/common';
import { ErrorCode } from '@marketpilot/contracts';
import type { PrismaService, TenantTx } from '@/infra/prisma';
import type { CalendarReadService } from '@/modules/calendar';
import type { IdeasService, PlanIdea } from '@/modules/studio';
import { PlanFormatRegistry, type PlanFormatHandler } from './plan-format.registry';
import { PlanRunner, buildStalled, draftingExpired } from './plan.runner';
import { LlmError } from '@/infra/llm-providers';

const SLOW_MESSAGE = 'Making the drafts took too long. Try again';

const prefill = { kind: 'post', brief: 'A jar on a kitchen table', headline: null, design: null, format: 'portrait', productId: null };
const idea = (id: string): PlanIdea => ({ id, title: `title ${id}`, hook: 'hook', reason: 'reason', prefill, occasionDate: null }) as PlanIdea;

const settings = {
  format: 'image',
  period: 'week',
  postsPerDay: 1,
  postingDays: [0],
  times: ['18:00'],
  productIds: [],
  platforms: ['instagram'],
};

function plan(overrides: Record<string, unknown> = {}, items: Record<string, unknown>[] = []) {
  return {
    id: 'p1',
    workspaceId: 'w1',
    brandId: 'b1',
    requestedByUserId: 'u1',
    status: 'queued',
    period: 'week',
    fromDay: '2027-01-04',
    toDay: '2027-01-10',
    config: settings,
    message: null,
    createdAt: new Date(),
    items,
    ...overrides,
  };
}

function setup(options: { plan: ReturnType<typeof plan>; batchStatus?: 'ready' | 'queued' | 'failed'; posts?: unknown[] }) {
  const updates: Record<string, unknown>[] = [];
  const tx = {
    postPlan: {
      findUniqueOrThrow: jest.fn().mockResolvedValue(options.plan),
      update: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    postPlanItem: {
      update: jest.fn(async ({ data }: { data: Record<string, unknown> }) => updates.push(data)),
      createMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    membership: { findFirst: jest.fn().mockResolvedValue({ role: 'owner' }) },
    brand: { findUniqueOrThrow: jest.fn().mockResolvedValue({ timeZone: 'UTC' }) },
    $executeRaw: jest.fn().mockResolvedValue(0),
  } as unknown as TenantTx;
  const prisma = { withTenant: (_w: string, work: (t: TenantTx) => unknown) => work(tx) } as unknown as PrismaService;
  const ideas = {
    planBatch: jest.fn().mockResolvedValue(
      options.batchStatus === 'queued'
        ? { status: 'queued', ideas: [], message: null }
        : options.batchStatus === 'failed'
          ? { status: 'failed', ideas: [], message: 'Ideas failed' }
          : { status: 'ready', ideas: [idea('i1'), idea('i2')], message: null },
    ),
  };
  const calendar = { range: jest.fn().mockResolvedValue({ posts: options.posts ?? [] }) };
  const handler: PlanFormatHandler = { format: 'image', start: jest.fn().mockResolvedValue({ status: 'making', generationId: 'g1' }), complete: jest.fn().mockResolvedValue(null) };
  const runner = new PlanRunner(prisma, ideas as unknown as IdeasService, calendar as unknown as CalendarReadService, new PlanFormatRegistry([handler]));
  return { runner, tx, handler, ideas, calendar, updates };
}

describe('PlanRunner: drafting a confirmed plan', () => {
  it('starts every waiting picture under its own item, in order', async () => {
    const items = [0, 1, 2].map((position) => ({ id: `i${position}`, workspaceId: 'w1', position, ideaId: 'd1', format: 'image', platforms: ['instagram'], status: 'waiting' }));
    const { runner, handler } = setup({ plan: plan({}, items) });
    await runner.advance('p1', 'w1');
    expect((handler.start as jest.Mock).mock.calls.map((call) => call[0].item.id)).toEqual(['i0', 'i1', 'i2']);
  });

  it('keeps drafting the others when one picture fails', async () => {
    const items = [0, 1].map((position) => ({ id: `i${position}`, workspaceId: 'w1', position, ideaId: 'd1', format: 'image', platforms: ['instagram'], status: 'waiting' }));
    const { runner, handler, updates } = setup({ plan: plan({}, items) });
    (handler.start as jest.Mock).mockRejectedValueOnce(new Error('boom')).mockResolvedValueOnce({ status: 'making', generationId: 'g2' });
    await runner.advance('p1', 'w1');
    expect(handler.start).toHaveBeenCalledTimes(2);
    expect(updates).toContainEqual(expect.objectContaining({ status: 'failed' }));
    expect(updates).toContainEqual({ status: 'making', generationId: 'g2' });
  });

  it('leaves an item waiting when the generation is only rate limited', async () => {
    const items = [{ id: 'i0', workspaceId: 'w1', position: 0, ideaId: 'd1', format: 'image', platforms: ['instagram'], status: 'waiting' }];
    const { runner, handler, updates } = setup({ plan: plan({}, items) });
    (handler.start as jest.Mock).mockRejectedValueOnce(new DomainError(ErrorCode.RateLimited, 'Wait', 429));
    await runner.advance('p1', 'w1');
    expect(updates).toEqual([]);
  });

  it('hands each item the platforms it was confirmed with', async () => {
    const items = [{ id: 'i0', workspaceId: 'w1', position: 0, ideaId: 'd1', format: 'image', platforms: ['instagram', 'facebook'], status: 'waiting' }];
    const { runner, handler } = setup({ plan: plan({}, items) });
    await runner.advance('p1', 'w1');
    expect((handler.start as jest.Mock).mock.calls[0][0].platforms).toEqual(['instagram', 'facebook']);
  });
});

describe('PlanRunner: preparing a configured plan for review', () => {
  it('turns the ideas for each day into proposed items and moves the plan to review', async () => {
    const { runner, tx } = setup({ plan: plan({ status: 'building' }) });
    await runner.advance('p1', 'w1');
    const created = (tx.postPlanItem.createMany as jest.Mock).mock.calls[0][0].data;
    expect(created).toEqual([
      expect.objectContaining({ day: '2027-01-04', time: '18:00', ideaId: 'i1', status: 'proposed', platforms: ['instagram'] }),
    ]);
    expect((tx.postPlan.updateMany as jest.Mock).mock.calls[0][0]).toMatchObject({ where: { id: 'p1', status: 'building' }, data: { status: 'review' } });
  });

  it('waits while the ideas for its days are still being written', async () => {
    const { runner, tx } = setup({ plan: plan({ status: 'building' }), batchStatus: 'queued' });
    await runner.advance('p1', 'w1');
    expect(tx.postPlanItem.createMany).not.toHaveBeenCalled();
    expect(tx.postPlan.updateMany).not.toHaveBeenCalled();
  });

  it('skips a slot that already has a post at that time', async () => {
    const { runner, tx } = setup({ plan: plan({ status: 'building' }), posts: [{ day: '2027-01-04', time: '18:00', approval: 'approved' }] });
    await runner.advance('p1', 'w1');
    expect(tx.postPlanItem.createMany).not.toHaveBeenCalled();
  });

  it('writes nothing when the plan was cancelled while it was being prepared', async () => {
    const { runner, tx } = setup({ plan: plan({ status: 'building' }) });
    (tx.postPlan.updateMany as jest.Mock).mockResolvedValueOnce({ count: 0 });
    await runner.advance('p1', 'w1');
    expect(tx.postPlanItem.createMany).not.toHaveBeenCalled();
  });

  it('fails the plan when ideas could not be written for any of its days', async () => {
    const { runner, tx } = setup({ plan: plan({ status: 'building' }), batchStatus: 'failed' });
    await runner.advance('p1', 'w1');
    expect(tx.postPlanItem.createMany).not.toHaveBeenCalled();
    expect((tx.postPlan.updateMany as jest.Mock).mock.calls[0][0].data).toMatchObject({ status: 'failed', message: 'Ideas failed' });
  });
});

describe('PlanRunner: the drafting window starts at confirmation', () => {
  const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
  const waiting = [{ id: 'i0', workspaceId: 'w1', planId: 'p1', position: 0, day: '2027-01-04', time: '18:00', ideaId: 'd1', format: 'image', productId: null, platforms: ['instagram'], status: 'waiting', generationId: null, postId: null, message: null }];

  it('a plan created 45 minutes ago and confirmed 5 minutes ago still drafts', async () => {
    const { runner, handler, tx } = setup({ plan: plan({ status: 'queued', createdAt: minutesAgo(45), confirmedAt: minutesAgo(5) }, waiting) });
    await runner.advance('p1', 'w1');
    expect(handler.start).toHaveBeenCalledTimes(1);
    expect(tx.postPlan.updateMany).not.toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ message: SLOW_MESSAGE }) }));
  });

  it('a plan confirmed more than 30 minutes ago is given up', async () => {
    const { runner, handler, tx } = setup({ plan: plan({ status: 'queued', createdAt: minutesAgo(45), confirmedAt: minutesAgo(31) }, waiting) });
    await runner.advance('p1', 'w1');
    expect(handler.start).not.toHaveBeenCalled();
    expect((tx.postPlan.updateMany as jest.Mock).mock.calls[0][0].data).toMatchObject({ status: 'failed', message: SLOW_MESSAGE });
  });

  it('a plan still under review after 30 minutes is never expired or drafted', async () => {
    const { runner, handler, tx } = setup({ plan: plan({ status: 'review', createdAt: minutesAgo(45), confirmedAt: null }, waiting) });
    await runner.advance('p1', 'w1');
    expect(handler.start).not.toHaveBeenCalled();
    expect(tx.postPlan.updateMany).not.toHaveBeenCalled();
  });

  it('a plan still being gathered after 30 minutes is not expired', async () => {
    const { runner, tx } = setup({ plan: plan({ status: 'building', createdAt: minutesAgo(45), confirmedAt: null }) , batchStatus: 'queued' });
    await runner.advance('p1', 'w1');
    expect(tx.postPlan.updateMany).not.toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ message: SLOW_MESSAGE }) }));
  });

  it('a cancelled plan is left alone', async () => {
    const { runner, handler, tx } = setup({ plan: plan({ status: 'cancelled', createdAt: minutesAgo(45), confirmedAt: minutesAgo(40) }, waiting) });
    await runner.advance('p1', 'w1');
    expect(handler.start).not.toHaveBeenCalled();
    expect(tx.postPlan.updateMany).not.toHaveBeenCalled();
  });

  it('a plan from before confirmation existed keeps its creation-time window', () => {
    expect(draftingExpired({ status: 'queued', confirmedAt: null, createdAt: minutesAgo(31) }, new Date())).toBe(true);
    expect(draftingExpired({ status: 'queued', confirmedAt: null, createdAt: minutesAgo(2) }, new Date())).toBe(false);
  });
});

describe('PlanRunner: the drafting budget, temporary failures and abandoned builds', () => {
  const minutesAgo = (minutes: number) => new Date(Date.now() - minutes * 60_000);
  const item = (id: string, position: number) => ({ id, workspaceId: 'w1', planId: 'p1', position, day: '2027-01-04', time: '18:00', ideaId: 'd1', format: 'image', productId: null, platforms: ['instagram'], status: 'waiting', generationId: null, postId: null, message: null });

  it('a 28-picture plan confirmed 31 minutes ago still has its full window', () => {
    const items = Array.from({ length: 28 }, (_, i) => ({ status: 'waiting' as const, id: `i${i}` }));
    expect(draftingExpired({ status: 'queued', confirmedAt: minutesAgo(31), createdAt: minutesAgo(40), items }, new Date())).toBe(false);
  });

  it('a 28-picture plan is given up only after its own window, not the old fixed 30 minutes', () => {
    const items = Array.from({ length: 28 }, (_, i) => ({ status: 'waiting' as const, id: `i${i}` }));
    expect(draftingExpired({ status: 'queued', confirmedAt: minutesAgo(80), createdAt: minutesAgo(90), items }, new Date())).toBe(true);
  });

  it('removed pictures do not count toward the window', () => {
    const items = [{ status: 'removed' }, { status: 'removed' }, { status: 'waiting' }];
    expect(draftingExpired({ status: 'queued', confirmedAt: minutesAgo(12), createdAt: minutesAgo(12), items }, new Date())).toBe(true);
  });

  it('a temporary database or AI failure is raised to the scanner, not turned into a failed item', async () => {
    const { runner, handler, updates } = setupTransient(new LlmError('timeout', 'slow'));
    await expect(runner.advance('p1', 'w1')).rejects.toBeInstanceOf(LlmError);
    expect(updates.filter((u) => u.status === 'failed')).toHaveLength(0);
    expect(handler.start).toHaveBeenCalled();
  });

  it('a permanent failure still fails only its item', async () => {
    const { runner, handler, updates } = setupTransient(new Error('bad brief'));
    await runner.advance('p1', 'w1');
    expect(updates).toContainEqual(expect.objectContaining({ status: 'failed' }));
    expect(handler.start).toHaveBeenCalled();
  });

  it('a plan whose ideas have not moved for an hour, and that nothing is working on, is abandoned', async () => {
    const { runner, tx } = setup({ plan: plan({ status: 'building', createdAt: minutesAgo(90) }), batchStatus: 'queued' });
    await runner.advance('p1', 'w1');
    expect((tx.postPlan.updateMany as jest.Mock).mock.calls[0][0].data).toMatchObject({ status: 'failed', message: expect.stringContaining('stopped') });
  });

  it('a plan whose ideas are still being written is not abandoned', async () => {
    const { runner, tx } = setup({ plan: plan({ status: 'building', createdAt: minutesAgo(90) }), batchStatus: 'queued' });
    const planBatch = (runner as unknown as { ideas: { planBatch: jest.Mock } }).ideas.planBatch;
    planBatch.mockResolvedValue({ status: 'running', ideas: [], message: null, touchedAt: new Date(), live: true });
    await runner.advance('p1', 'w1');
    expect(tx.postPlan.updateMany).not.toHaveBeenCalled();
  });

  it('buildStalled needs a waiting batch, nothing live, and no movement for an hour', () => {
    const now = new Date();
    expect(buildStalled({ createdAt: minutesAgo(90) }, [{ status: 'queued', live: false, touchedAt: minutesAgo(90) }], now)).toBe(true);
    expect(buildStalled({ createdAt: minutesAgo(90) }, [{ status: 'running', live: true, touchedAt: minutesAgo(90) }], now)).toBe(false);
    expect(buildStalled({ createdAt: minutesAgo(90) }, [{ status: 'queued', live: false, touchedAt: minutesAgo(5) }], now)).toBe(false);
    expect(buildStalled({ createdAt: minutesAgo(90) }, [{ status: 'ready', live: false, touchedAt: minutesAgo(90) }], now)).toBe(false);
  });

  it('fail ends an open plan with the given message', async () => {
    const { runner, tx } = setup({ plan: plan({ status: 'queued' }, [item('i0', 0)]) });
    await runner.fail('p1', 'w1', 'Stopped for a reason');
    expect((tx.postPlan.updateMany as jest.Mock).mock.calls.at(-1)?.[0].data).toMatchObject({ status: 'failed', message: 'Stopped for a reason' });
  });
});

// A runner whose picture step fails with the given error.
function setupTransient(error: Error) {
  const handler = { format: 'image' as const, start: jest.fn().mockRejectedValue(error), complete: jest.fn() };
  const updates: Record<string, unknown>[] = [];
  const tx = {
    postPlan: { findUniqueOrThrow: jest.fn().mockResolvedValue({ id: 'p1', workspaceId: 'w1', brandId: 'b1', requestedByUserId: 'u1', status: 'queued', period: 'week', fromDay: '2027-01-04', toDay: '2027-01-10', config: {}, message: null, createdAt: new Date(), items: [{ id: 'i0', workspaceId: 'w1', planId: 'p1', position: 0, day: '2027-01-04', time: '18:00', ideaId: 'd1', format: 'image', productId: null, platforms: ['instagram'], status: 'waiting', generationId: null, postId: null, message: null }] }), updateMany: jest.fn(), update: jest.fn() },
    postPlanItem: { update: jest.fn(async (args: { data: Record<string, unknown> }) => updates.push(args.data)) },
    membership: { findFirst: jest.fn().mockResolvedValue({ role: 'owner' }) },
    brand: { findUniqueOrThrow: jest.fn().mockResolvedValue({ timeZone: 'UTC' }) },
    $executeRaw: jest.fn().mockResolvedValue(0),
  };
  const prisma = { withTenant: (_w: string, work: (t: unknown) => unknown) => work(tx) } as never;
  const runner = new PlanRunner(prisma, { planBatch: jest.fn() } as never, { range: jest.fn() } as never, new PlanFormatRegistry([handler]));
  return { runner, handler, updates };
}
