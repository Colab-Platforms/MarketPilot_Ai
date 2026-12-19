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
  startDay: future,
  postsPerDay: 1,
  postingDates: [future, '2099-01-07'],
  times: ['18:00'],
  productIds: [] as string[],
  platforms: ['instagram' as const],
};

function build(overrides: { tx?: Partial<Record<string, unknown>>; formats?: PlanFormatHandler[] } = {}) {
  const tx = {
    postPlan: {
      findUnique: jest.fn().mockResolvedValue(null),
      count: jest.fn().mockResolvedValue(0),
      create: jest.fn().mockResolvedValue({ id: 'p1' }),
      findFirst: jest.fn(),
      updateMany: jest.fn().mockResolvedValue({ count: 1 }),
    },
    brand: { findUniqueOrThrow: jest.fn().mockResolvedValue({ timeZone: 'Asia/Kolkata' }) },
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
  const ideas = { readyDays: jest.fn(async () => new Set<string>()) };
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
    await expectValidation(
      service.createPlan(principal, { ...request, productIds: ['0190c8a2-0000-7000-8000-000000000009'] }, 'key-4'),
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
