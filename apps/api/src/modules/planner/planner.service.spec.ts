import { ErrorCode, type Planner } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import type { PrismaService, TenantTx } from '@/infra/prisma';
import type { AuthPrincipal } from '@/modules/identity';
import { PlanFormatRegistry, type PlanFormatHandler } from './plan-format.registry';
import { PlannerService } from './planner.service';

const WORKSPACE = 'w1';
const principal: AuthPrincipal = { workspaceId: WORKSPACE, userId: 'u1', role: 'owner' } as AuthPrincipal;
const future = '2099-01-05';
const request = {
  format: 'image' as const,
  period: 'week' as const,
  productMode: 'ai' as const,
  startDay: future,
  postsPerDay: 1,
  postingDates: [future, '2099-01-07'],
  times: ['18:00'],
  productIds: [] as string[],
  platforms: ['instagram' as const],
};

function build(overrides: { tx?: Partial<Record<string, unknown>>; formats?: PlanFormatHandler[]; ideas?: Record<string, unknown> } = {}) {
  const tx = {
    postPlan: {
      findUnique: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({ id: 'p1' }),
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    brand: { findUniqueOrThrow: jest.fn().mockResolvedValue({ timeZone: 'Asia/Kolkata' }) },
    $executeRaw: jest.fn().mockResolvedValue(0),
    brandProduct: { findMany: jest.fn().mockResolvedValue([]) },
    brandService: { findMany: jest.fn().mockResolvedValue([]) },
    socialConnection: { findMany: jest.fn().mockResolvedValue([{ platform: 'instagram' }]) },
    postPlanItem: { updateMany: jest.fn().mockResolvedValue({ count: 0 }), update: jest.fn() },
    ...overrides.tx,
  };
  const withTenant = jest.fn(async (_workspace: string, work: (t: TenantTx) => unknown) => work(tx as unknown as TenantTx));
  const prisma = { withTenant } as unknown as PrismaService;
  const profiles = { brandIdOf: jest.fn().mockResolvedValue('b1') };
  const scanner = { wake: jest.fn() };
  const ai = { available: true };
  const images = { available: true };
  const handler: PlanFormatHandler = { format: 'image', start: jest.fn(), complete: jest.fn() };
  const formats = new PlanFormatRegistry(overrides.formats ?? [handler]);
  const ideas = {
    readyDays: jest.fn(async () => new Set<string>()),
    regeneratePostIdea: jest.fn(async () => ({
      workspaceId: WORKSPACE,
      batchId: 'batch-1',
      position: 9,
      productId: '22222222-2222-4222-8222-222222222222',
      productName: 'T-shirts',
      title: 'A new angle',
      hook: 'A new hook',
      whyNow: { type: 'evergreen', label: 'Evergreen', signalId: null },
      format: 'portrait',
      prefill: {},
    })),
    ...overrides.ideas,
  };
  const service = new PlannerService(prisma, ai as never, images as never, profiles as never, scanner as never, formats, ideas as never);
  const read = jest.spyOn(service, 'read').mockResolvedValue({} as Planner);
  return { service, tx, withTenant, scanner, read };
}

const expectValidation = (promise: Promise<unknown>, field?: string) =>
  expect(promise).rejects.toEqual(
    expect.objectContaining({ code: ErrorCode.Validation, ...(field ? { details: expect.objectContaining({ fields: expect.objectContaining({ [field]: expect.any(String) }) }) } : {}) }),
  );

describe('PlannerService.createPlan', () => {
  it('saves the settings as a building plan, reads it back and wakes the scanner', async () => {
    const { service, tx, withTenant, scanner, read } = build();
    await service.createPlan(principal, request, 'key-1');
    expect(withTenant).toHaveBeenCalledWith(WORKSPACE, expect.any(Function));
    expect(tx.postPlan.create).toHaveBeenCalledWith({
      data: expect.objectContaining({
        workspaceId: WORKSPACE,
        status: 'building',
        idempotencyKey: 'key-1',
        period: 'week',
        fromDay: future,
        toDay: '2099-01-11',
        config: expect.objectContaining({ postingDates: [future, '2099-01-07'], platforms: ['instagram'] }),
      }),
    });
    expect(scanner.wake).toHaveBeenCalled();
    expect(read).toHaveBeenCalled();
  });

  it('stores the time chosen for each post, and plans with those exact times', async () => {
    const { service, tx } = build();
    await service.createPlan(principal, { ...request, postsPerDay: 2, times: ['09:00', '18:00'] }, 'key-times');
    const created = (tx.postPlan.create as jest.Mock).mock.calls[0]![0].data;
    expect(created.config).toEqual(expect.objectContaining({ postsPerDay: 2, times: ['09:00', '18:00'] }));
    expect(created.config).not.toHaveProperty('time');
  });

  describe('post-level products', () => {
    const P1 = '11111111-1111-4111-8111-111111111111';
    const P2 = '22222222-2222-4222-8222-222222222222';
    const P3 = '33333333-3333-4333-8333-333333333333';
    const twoPosts = {
      ...request,
      productMode: 'manual' as const,
      postingDates: [future],
      postsPerDay: 2,
      times: ['09:00', '18:00'],
      productIds: [],
      assignments: [
        { day: future, time: '09:00', productId: P1 },
        { day: future, time: '18:00', productId: P2 },
      ],
    };
    const catalogue = {
      brandProduct: { findMany: jest.fn().mockResolvedValue([{ id: P1 }, { id: P2 }]) },
      brandService: { findMany: jest.fn().mockResolvedValue([]) },
    };

    it('stores the product of each post, and the plan’s products are the ones its posts use', async () => {
      const { service, tx } = build({ tx: catalogue });
      await service.createPlan(principal, twoPosts, 'key-products');
      const config = (tx.postPlan.create as jest.Mock).mock.calls[0]![0].data.config;
      expect(config.assignments).toEqual(twoPosts.assignments);
      expect([...config.productIds].sort()).toEqual([P1, P2].sort());
    });

    it('refuses a post product that is not in this brand’s catalogue, before saving anything', async () => {
      const { service, tx } = build({ tx: { ...catalogue, brandProduct: { findMany: jest.fn().mockResolvedValue([{ id: P1 }]) } } });
      await expectValidation(service.createPlan(principal, twoPosts, 'key-foreign'), 'productIds');
      expect(tx.postPlan.create).not.toHaveBeenCalled();
    });

    it('refuses a product assigned to a post the plan does not have', async () => {
      const { service, tx } = build({ tx: { ...catalogue, brandProduct: { findMany: jest.fn().mockResolvedValue([{ id: P1 }, { id: P2 }, { id: P3 }]) } } });
      const stray = { ...twoPosts, assignments: [...twoPosts.assignments, { day: future, time: '12:00', productId: P3 }] };
      await expectValidation(service.createPlan(principal, stray, 'key-stray'), 'assignments');
      expect(tx.postPlan.create).not.toHaveBeenCalled();
    });

    it('one product for every post on a day is saved as that product on each post', async () => {
      const { service, tx } = build({ tx: catalogue });
      const sameDay = { ...twoPosts, assignments: [{ day: future, time: '09:00', productId: P2 }, { day: future, time: '18:00', productId: P2 }] };
      await service.createPlan(principal, sameDay, 'key-day');
      const config = (tx.postPlan.create as jest.Mock).mock.calls[0]![0].data.config;
      expect(config.assignments.map((a: { productId: string }) => a.productId)).toEqual([P2, P2]);
      expect(config.productIds).toEqual([P2]);
    });

    it('one product for the whole plan is saved as that product on every post', async () => {
      const { service, tx } = build({ tx: catalogue });
      const wholePlan = { ...twoPosts, postingDates: [future, '2099-01-07'], assignments: [future, '2099-01-07'].flatMap((day) => ['09:00', '18:00'].map((time) => ({ day, time, productId: P1 }))) };
      await service.createPlan(principal, wholePlan, 'key-plan');
      const config = (tx.postPlan.create as jest.Mock).mock.calls[0]![0].data.config;
      expect(config.assignments).toHaveLength(4);
      expect(config.productIds).toEqual([P1]);
    });

    it('AI mode is saved with no per-post products, and no product list', async () => {
      const { service, tx } = build({ tx: catalogue });
      await service.createPlan(principal, { ...request, productMode: 'ai', productIds: [], postingDates: [future], postsPerDay: 2, times: ['09:00', '18:00'] }, 'key-ai');
      const config = (tx.postPlan.create as jest.Mock).mock.calls[0]![0].data.config;
      expect(config.productMode).toBe('ai');
      expect(config.assignments).toBeUndefined();
      expect(config.productIds).toEqual([]);
    });

    it('AI mode refuses a product list, since AI picks the products', async () => {
      const { service, tx } = build({ tx: catalogue });
      await expectValidation(service.createPlan(principal, { ...request, productMode: 'ai', productIds: [P1] }, 'key-ai-list'), 'productIds');
      expect(tx.postPlan.create).not.toHaveBeenCalled();
    });

    it('manual mode refuses a plan whose products do not cover every post after the post count changed', async () => {
      const { service, tx } = build({ tx: catalogue });
      // Two posts a day now, but only the first post has a product (or none) chosen.
      const changed = { ...twoPosts, assignments: [{ day: future, time: '09:00', productId: P1 }] };
      await expectValidation(service.createPlan(principal, changed, 'key-count'), 'assignments');
      expect(tx.postPlan.create).not.toHaveBeenCalled();
    });

    it('a post without a product is a brand post', async () => {
      const { service, tx } = build({ tx: catalogue });
      await service.createPlan(principal, { ...twoPosts, assignments: [{ day: future, time: '09:00', productId: null }, { day: future, time: '18:00', productId: P2 }] }, 'key-brand');
      const config = (tx.postPlan.create as jest.Mock).mock.calls[0]![0].data.config;
      expect(config.assignments[0].productId).toBeNull();
    });
  });

  describe('the start date', () => {
    // 11:30 on Monday 4 January 2027 in Asia/Kolkata, which is the brand's zone in these tests.
    const NOW = new Date('2027-01-04T06:00:00Z');
    beforeEach(() => jest.useFakeTimers({ now: NOW }));
    afterEach(() => jest.useRealTimers());

    it('starts today, in the brand timezone, when no start day is given', async () => {
      const { service, tx } = build();
      await service.createPlan(principal, { ...request, startDay: null, postingDates: ['2027-01-04'] }, 'key-default');
      expect(tx.postPlan.create).toHaveBeenCalledWith({ data: expect.objectContaining({ fromDay: '2027-01-04', toDay: '2027-01-10' }) });
    });

    it('saves a future start day as the first of the seven days', async () => {
      const { service, tx } = build();
      await service.createPlan(principal, { ...request, startDay: '2027-01-08', postingDates: ['2027-01-08'] }, 'key-future');
      expect(tx.postPlan.create).toHaveBeenCalledWith({ data: expect.objectContaining({ fromDay: '2027-01-08', toDay: '2027-01-14' }) });
    });

    it('refuses a start day in the past', async () => {
      const { service, tx } = build();
      await expectValidation(service.createPlan(principal, { ...request, startDay: '2027-01-03' }, 'key-past'), 'startDay');
      expect(tx.postPlan.create).not.toHaveBeenCalled();
    });

    it('refuses a chosen posting date outside the seven days, before saving anything', async () => {
      const { service, tx } = build();
      await expectValidation(
        service.createPlan(principal, { ...request, startDay: '2027-01-04', postingDates: ['2027-01-04', '2027-01-11'] }, 'key-outside'),
        'postingDates',
      );
      expect(tx.postPlan.create).not.toHaveBeenCalled();
    });

    it('refuses a plan with no posting time left in its week, before saving anything', async () => {
      const { service, tx } = build();
      await expectValidation(
        service.createPlan(principal, { ...request, startDay: '2027-01-04', postingDates: ['2027-01-04'], times: ['09:00'], postsPerDay: 1 }, 'key-none'),
        'startDay',
      );
      expect(tx.postPlan.create).not.toHaveBeenCalled();
    });
  });

  it('returns the first plan again for a repeated request with the same key', async () => {
    const { service, tx } = build({ tx: { postPlan: { findUnique: jest.fn().mockResolvedValue({ id: 'p1' }), count: jest.fn(), create: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn() } } });
    await service.createPlan(principal, request, 'key-1');
    expect((tx.postPlan as unknown as { create: jest.Mock }).create).not.toHaveBeenCalled();
  });

  it('refuses a format that is not available, before touching the database', async () => {
    const { service, withTenant } = build();
    await expect(service.createPlan(principal, { ...request, format: 'reel' } as never, 'key-2')).rejects.toBeInstanceOf(DomainError);
    expect(withTenant).not.toHaveBeenCalled();
  });

  it('refuses a start day before tomorrow', async () => {
    const { service } = build();
    await expectValidation(service.createPlan(principal, { ...request, startDay: '2000-01-03' }, 'key-3'), 'startDay');
  });

  it('refuses products that are not in this brand’s catalogue', async () => {
    const { service, tx } = build();
    const unowned = '0190c8a2-0000-7000-8000-000000000009';
    await expectValidation(
      service.createPlan(
        principal,
        { ...request, productMode: 'manual', postingDates: [future], postsPerDay: 1, times: ['18:00'], assignments: [{ day: future, time: '18:00', productId: unowned }] },
        'key-4',
      ),
      'productIds',
    );
    expect(tx.brandProduct.findMany).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ brandId: 'b1' }) }));
    expect(tx.postPlan.create).not.toHaveBeenCalled();
  });

  it('refuses a place that is not connected', async () => {
    const { service, tx } = build({ tx: { socialConnection: { findMany: jest.fn().mockResolvedValue([]) } } });
    await expectValidation(service.createPlan(principal, request, 'key-5'), 'platforms');
    expect(tx.postPlan.create).not.toHaveBeenCalled();
  });

  it('refuses a second open plan for the brand', async () => {
    const { service } = build({ tx: { postPlan: { findUnique: jest.fn().mockResolvedValue(null), count: jest.fn().mockResolvedValue(1), create: jest.fn(), findFirst: jest.fn(), updateMany: jest.fn() } } });
    await expect(service.createPlan(principal, request, 'key-6')).rejects.toEqual(expect.objectContaining({ code: ErrorCode.Conflict }));
  });

  it('refuses a plan for someone who cannot plan', async () => {
    const { service } = build();
    await expect(service.createPlan({ ...principal, role: 'creator' } as AuthPrincipal, request, 'key-7')).rejects.toEqual(
      expect.objectContaining({ code: ErrorCode.Forbidden }),
    );
  });
});

describe('PlannerService.confirmPlan', () => {
  const reviewPlan = (overrides: Record<string, unknown> = {}) => ({
    id: 'p1',
    workspaceId: WORKSPACE,
    brandId: 'b1',
    status: 'review',
    version: 3,
    config: { format: 'image', period: 'week', postsPerDay: 1, postingDates: ['2027-01-04'], times: ['18:00'], productIds: [], platforms: ['instagram'] },
    confirmedAt: null,
    items: [{ id: 'i1', status: 'proposed' }],
    ...overrides,
  });

  it('queues the drafts once and moves the proposed items to waiting', async () => {
    const { service, tx, scanner } = build({ tx: { postPlan: { findFirst: jest.fn().mockResolvedValue(reviewPlan()), updateMany: jest.fn().mockResolvedValue({ count: 1 }), create: jest.fn(), count: jest.fn(), findUnique: jest.fn() }, postPlanItem: { updateMany: jest.fn().mockResolvedValue({ count: 1 }) }, brandProduct: { findMany: jest.fn() }, brandService: { findMany: jest.fn() }, socialConnection: { findMany: jest.fn().mockResolvedValue([{ platform: 'instagram' }]) }, brand: {} } });
    await service.confirmPlan(principal, 'p1', 3);
    expect((tx.postPlan as unknown as { updateMany: jest.Mock }).updateMany).toHaveBeenCalledWith({
      where: { id: 'p1', version: 3, status: 'review' },
      data: expect.objectContaining({ status: 'queued' }),
    });
    expect((tx.postPlanItem as unknown as { updateMany: jest.Mock }).updateMany).toHaveBeenCalledWith({
      where: { planId: 'p1', status: 'proposed' },
      data: { status: 'waiting' },
    });
    expect(scanner.wake).toHaveBeenCalled();
  });

  it('answers a repeated confirmation without queuing again', async () => {
    const { service, tx } = build({ tx: { postPlan: { findFirst: jest.fn().mockResolvedValue(reviewPlan({ status: 'queued', confirmedAt: new Date() })), updateMany: jest.fn(), create: jest.fn(), count: jest.fn(), findUnique: jest.fn() }, brand: {} } });
    await service.confirmPlan(principal, 'p1', 3);
    expect((tx.postPlan as unknown as { updateMany: jest.Mock }).updateMany).not.toHaveBeenCalled();
  });

  it('refuses a confirmation made from an older version', async () => {
    const { service } = build({ tx: { postPlan: { findFirst: jest.fn().mockResolvedValue(reviewPlan()), updateMany: jest.fn(), create: jest.fn(), count: jest.fn(), findUnique: jest.fn() }, brand: {} } });
    await expect(service.confirmPlan(principal, 'p1', 2)).rejects.toEqual(expect.objectContaining({ code: ErrorCode.Conflict }));
  });

  it('refuses a plan where every post was removed', async () => {
    const { service } = build({ tx: { postPlan: { findFirst: jest.fn().mockResolvedValue(reviewPlan({ items: [{ id: 'i1', status: 'removed' }] })), updateMany: jest.fn(), create: jest.fn(), count: jest.fn(), findUnique: jest.fn() }, brand: {} } });
    await expect(service.confirmPlan(principal, 'p1', 3)).rejects.toEqual(expect.objectContaining({ code: ErrorCode.Conflict }));
  });

  it('looks only in the caller’s workspace', async () => {
    const { service, withTenant } = build({ tx: { postPlan: { findFirst: jest.fn().mockResolvedValue(null), updateMany: jest.fn(), create: jest.fn(), count: jest.fn(), findUnique: jest.fn() }, brand: {} } });
    await expect(service.confirmPlan(principal, 'p1', 3)).rejects.toEqual(expect.objectContaining({ code: ErrorCode.NotFound }));
    expect(withTenant).toHaveBeenCalledWith(WORKSPACE, expect.any(Function));
  });
});

describe('changing a post in review', () => {
  const P1 = '11111111-1111-4111-8111-111111111111';
  const P2 = '22222222-2222-4222-8222-222222222222';
  const reviewWith = (items: Record<string, unknown>[]) => ({
    id: 'p1',
    workspaceId: WORKSPACE,
    brandId: 'b1',
    status: 'review',
    version: 3,
    fromDay: '2099-01-05',
    toDay: '2099-01-11',
    config: { format: 'image', period: 'week', postsPerDay: 1, postingDates: ['2099-01-05'], times: ['09:00'], productIds: [P1], platforms: ['instagram'] },
    confirmedAt: null,
    items,
  });
  const item = (overrides: Record<string, unknown> = {}) => ({
    id: 'i1',
    position: 0,
    day: '2099-01-05',
    time: '09:00',
    ideaId: 'd1',
    format: 'image',
    productId: P1,
    platforms: ['instagram'],
    status: 'proposed',
    message: null,
    ...overrides,
  });
  const catalogue = { brandProduct: { findMany: jest.fn().mockResolvedValue([{ id: P1 }, { id: P2 }]) }, brandService: { findMany: jest.fn().mockResolvedValue([]) } };
  const writes = (plan: unknown, extra: Record<string, unknown> = {}) => ({
    postPlan: { findFirst: jest.fn().mockResolvedValue(plan), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    postPlanItem: { update: jest.fn() },
    dailyIdea: { create: jest.fn(async (args: { data: Record<string, unknown> }) => ({ id: 'd2', ...args.data })), updateMany: jest.fn(), findMany: jest.fn().mockResolvedValue([]) },
    ...catalogue,
    ...extra,
  });

  it('changing the product keeps the post’s day, time and platforms', async () => {
    const tx = writes(reviewWith([item()]));
    const { service } = build({ tx });
    await service.updateItem(principal, 'p1', 'i1', { version: 3, productId: P2 });
    expect((tx.postPlanItem as unknown as { update: jest.Mock }).update).toHaveBeenCalledWith({ where: { id: 'i1' }, data: { productId: P2 } });
  });

  it('refuses a product that is not in this brand’s catalogue', async () => {
    const { service, tx } = build({ tx: writes(reviewWith([item()]), { brandProduct: { findMany: jest.fn().mockResolvedValue([{ id: P1 }]) } }) });
    await expectValidation(service.updateItem(principal, 'p1', 'i1', { version: 3, productId: P2 }), 'productIds');
    expect((tx.postPlanItem as unknown as { update: jest.Mock }).update).not.toHaveBeenCalled();
  });

  it('makes one post’s idea again for its current product, and changes nothing else', async () => {
    const tx = writes(reviewWith([item(), item({ id: 'i2', position: 1, day: '2099-01-06', ideaId: 'd3' })]));
    const regenerate = jest.fn(async () => ({ workspaceId: WORKSPACE, batchId: 'batch-1', position: 9, productId: P1, productName: 'Sneakers', title: 'A new angle', hook: 'h', whyNow: { type: 'evergreen', label: 'E', signalId: null }, format: 'portrait', prefill: {} }));
    const { service } = build({ tx, ideas: { regeneratePostIdea: regenerate } });
    await service.updateItem(principal, 'p1', 'i1', { version: 3, regenerate: true });
    expect(regenerate).toHaveBeenCalledWith(WORKSPACE, 'p1', '2099-01-05', { position: 0, productId: P1 });
    const created = (tx.dailyIdea as unknown as { create: jest.Mock }).create.mock.calls[0]![0].data;
    expect(created).toEqual(expect.objectContaining({ title: 'A new angle', productId: P1 }));
    expect((tx.postPlanItem as unknown as { update: jest.Mock }).update).toHaveBeenCalledWith({ where: { id: 'i1' }, data: { ideaId: 'd2', message: null } });
    expect((tx.dailyIdea as unknown as { updateMany: jest.Mock }).updateMany.mock.calls[0]![0]).toEqual({ where: { id: 'd1' }, data: { status: 'dismissed' } });
  });

  it('keeps the previous idea when the new one could not be made', async () => {
    const failing = jest.fn(async () => {
      throw new Error('The new idea repeated an existing one');
    });
    const tx = writes(reviewWith([item()]));
    const { service } = build({ tx, ideas: { regeneratePostIdea: failing } });
    await expect(service.updateItem(principal, 'p1', 'i1', { version: 3, regenerate: true })).rejects.toThrow();
    expect((tx.dailyIdea as unknown as { create: jest.Mock }).create).not.toHaveBeenCalled();
    expect((tx.postPlanItem as unknown as { update: jest.Mock }).update).not.toHaveBeenCalled();
  });

  it('a second regeneration from the same screen is refused, and stores nothing', async () => {
    const tx = writes(reviewWith([item()]));
    (tx.postPlan as unknown as { updateMany: jest.Mock }).updateMany.mockResolvedValue({ count: 0 });
    const { service } = build({ tx });
    await expect(service.updateItem(principal, 'p1', 'i1', { version: 3, regenerate: true })).rejects.toEqual(expect.objectContaining({ code: ErrorCode.Conflict }));
    expect((tx.dailyIdea as unknown as { create: jest.Mock }).create).not.toHaveBeenCalled();
  });

  it('refuses to confirm while a post’s idea was made for another product', async () => {
    const tx = writes(reviewWith([item({ productId: P2 })]), { dailyIdea: { findMany: jest.fn().mockResolvedValue([{ id: 'd1', productId: P1 }]) } });
    const { service } = build({ tx: { ...tx, postPlanItem: { updateMany: jest.fn() } } });
    await expect(service.confirmPlan(principal, 'p1', 3)).rejects.toEqual(expect.objectContaining({ code: ErrorCode.Conflict }));
  });
});

describe('reserved ideas when a post or plan changes', () => {
  const P1 = '11111111-1111-4111-8111-111111111111';
  const plan = (items: Record<string, unknown>[]) => ({
    id: 'p1',
    workspaceId: WORKSPACE,
    brandId: 'b1',
    status: 'review',
    version: 3,
    fromDay: '2099-01-05',
    toDay: '2099-01-11',
    config: { format: 'image', period: 'week', postsPerDay: 1, postingDates: ['2099-01-05'], times: ['09:00'], productIds: [], platforms: ['instagram'], productMode: 'ai' },
    confirmedAt: null,
    items,
  });
  const post = (overrides: Record<string, unknown> = {}) => ({
    id: 'i1',
    position: 0,
    day: '2099-01-05',
    time: '09:00',
    ideaId: 'd1',
    format: 'image',
    productId: P1,
    platforms: ['instagram'],
    status: 'proposed',
    message: null,
    ...overrides,
  });
  const fixture = (items: Record<string, unknown>[], raw: unknown[] = []) => ({
    postPlan: { findFirst: jest.fn().mockResolvedValue(plan(items)), updateMany: jest.fn().mockResolvedValue({ count: 1 }) },
    postPlanItem: { update: jest.fn() },
    dailyIdea: { findMany: jest.fn().mockResolvedValue([]), create: jest.fn(async (args: { data: Record<string, unknown> }) => ({ id: 'd2', ...args.data })), updateMany: jest.fn() },
    brandProduct: { findMany: jest.fn().mockResolvedValue([{ id: P1 }]) },
    brandService: { findMany: jest.fn().mockResolvedValue([]) },
    $queryRaw: jest.fn().mockResolvedValue(raw),
    $executeRaw: jest.fn().mockResolvedValue(1),
  });

  it('cancelling a plan gives its reserved ideas back to the pool', async () => {
    const tx = fixture([post()]);
    const { service } = build({ tx });
    await service.cancelPlan(principal, 'p1', 3);
    expect(tx.$executeRaw.mock.calls[0]).toContain('p1');
  });

  it('removing a post gives its reused idea back', async () => {
    const tx = fixture([post()]);
    const { service } = build({ tx });
    await service.updateItem(principal, 'p1', 'i1', { version: 3, removed: true });
    const released = JSON.stringify(tx.$executeRaw.mock.calls[0]);
    expect(released).toContain('p1');
    expect(released).toContain('d1');
  });

  it('restoring a removed post takes its idea again, and refuses if another plan has taken it', async () => {
    const tx = fixture([post({ status: 'removed' })], []);
    const { service } = build({ tx });
    await expect(service.updateItem(principal, 'p1', 'i1', { version: 3, removed: false })).rejects.toEqual(
      expect.objectContaining({ code: ErrorCode.Conflict }),
    );
    expect((tx.postPlanItem as unknown as { update: jest.Mock }).update).not.toHaveBeenCalled();
  });

  it('making a reused post’s idea again gives the old idea back, without dismissing it', async () => {
    const tx = fixture([post()]);
    const regenerate = jest.fn(async () => ({
      workspaceId: WORKSPACE,
      batchId: 'batch-1',
      position: 9,
      productId: P1,
      productName: 'Sneakers',
      title: 'A new angle',
      hook: 'h',
      whyNow: { type: 'evergreen', label: 'E', signalId: null },
      format: 'portrait',
      prefill: {},
    }));
    const { service } = build({ tx, ideas: { regeneratePostIdea: regenerate } });
    await service.updateItem(principal, 'p1', 'i1', { version: 3, regenerate: true });
    expect((tx.dailyIdea as unknown as { updateMany: jest.Mock }).updateMany).not.toHaveBeenCalledWith(expect.objectContaining({ data: { status: 'dismissed' } }));
  });
});

describe('a day’s own times when a plan is made', () => {
  const oneDay = {
    ...request,
    productMode: 'ai' as const,
    postingDates: [future],
    postsPerDay: 2,
    times: ['09:00', '18:00'],
    productIds: [],
  };

  it('stores the times set for a day, and plans that day with them', async () => {
    const { service, tx } = build();
    await service.createPlan(principal, { ...oneDay, dayTimes: [{ day: future, times: ['10:30', '20:00'] }] }, 'key-day-times');
    const config = (tx.postPlan.create as jest.Mock).mock.calls[0]![0].data.config;
    expect(config.dayTimes).toEqual([{ day: future, times: ['10:30', '20:00'] }]);
  });

  it('refuses times for a day that is not one of the posting dates, before saving anything', async () => {
    const { service, tx } = build();
    await expectValidation(
      service.createPlan(principal, { ...oneDay, dayTimes: [{ day: '2099-01-06', times: ['10:30', '20:00'] }] }, 'key-other-day'),
      'dayTimes',
    );
    expect(tx.postPlan.create).not.toHaveBeenCalled();
  });
});

