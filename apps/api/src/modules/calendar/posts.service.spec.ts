import { createPostSchema } from '@marketpilot/contracts';
import type { PrismaService, TenantTx } from '@/infra/prisma';
import type { BrandProfileService } from '@/modules/brand';
import type { EntitlementService } from '@/modules/billing';
import { PostsService, type PostActor } from './posts.service';

const owner: PostActor = { workspaceId: 'w1', userId: 'u1', role: 'owner' };
const creator: PostActor = { ...owner, role: 'creator' };
const approver: PostActor = { ...owner, role: 'approver' };
const tomorrow = new Date(Date.now() + 24 * 60 * 60_000);

function row(overrides: Record<string, unknown> = {}) {
  return {
    id: 'p1',
    brandId: 'b1',
    version: 3,
    format: 'image',
    title: '',
    caption: '',
    hashtags: [],
    linkUrl: null,
    firstComment: null,
    scheduledAt: tomorrow,
    timeZone: 'Asia/Kolkata',
    approval: 'approved',
    rejectionNote: null,
    media: [],
    targets: [{ platform: 'instagram', status: 'waiting', permalink: null, errorMessage: null, metric: null }],
    ...overrides,
  };
}

const content = {
  version: 3,
  title: '',
  caption: 'New caption',
  hashtags: [],
  linkUrl: null,
  firstComment: null,
  assetIds: ['a1'],
  platforms: ['instagram' as const],
};

function setup(current = row()) {
  const updateMany = jest.fn().mockResolvedValue({ count: 1 });
  const tx = {
    post: { findFirst: jest.fn().mockResolvedValue(current), updateMany },
    postMedia: { deleteMany: jest.fn(), createMany: jest.fn() },
    postTarget: { deleteMany: jest.fn(), createMany: jest.fn(), updateMany: jest.fn() },
    postEvent: { create: jest.fn() },
    asset: { findMany: jest.fn().mockResolvedValue([{ id: 'a1', kind: 'image' }]) },
  } as unknown as TenantTx;
  const prisma = { withTenant: (_w: string, work: (t: TenantTx) => unknown) => work(tx) } as unknown as PrismaService;
  const service = new PostsService(prisma, {} as BrandProfileService, {} as EntitlementService);
  return { service, written: () => updateMany.mock.calls[0][0].data };
}

describe('PostsService approval', () => {
  it('asks again when someone who cannot approve changes the content', async () => {
    const { service, written } = setup();
    await service.update(creator, 'p1', content);
    expect(written()).toMatchObject({ approval: 'pending', approvedVersion: null, version: 4 });
  });

  it('keeps approval, for the new version, when an approver edits', async () => {
    const { service, written } = setup();
    await service.update(owner, 'p1', content);
    expect(written()).toMatchObject({ approval: 'approved', approvedVersion: 4 });
  });

  it('keeps approval when only the time moves', async () => {
    const { service, written } = setup();
    await service.schedule(creator, 'p1', { version: 3, day: '2099-01-01', time: '18:00' });
    expect(written()).toMatchObject({ approvedVersion: 4 });
    expect(written()).not.toHaveProperty('approval');
  });

  it('does not approve a pending post just because it was moved', async () => {
    const { service, written } = setup(row({ approval: 'pending' }));
    await service.schedule(owner, 'p1', { version: 3, day: '2099-01-01', time: '18:00' });
    expect(written()).not.toHaveProperty('approval');
  });

  it('refuses a stale edit and a past time', async () => {
    const { service } = setup();
    await expect(service.approve(owner, 'p1', 2)).rejects.toMatchObject({ status: 409 });
    await expect(service.schedule(owner, 'p1', { version: 3, day: '2000-01-01', time: '10:00' })).rejects.toMatchObject({
      status: 400,
    });
  });

  it('refuses roles without the right', async () => {
    const { service } = setup();
    await expect(service.approve(creator, 'p1', 3)).rejects.toMatchObject({ status: 403 });
    await expect(service.update(approver, 'p1', content)).rejects.toMatchObject({ status: 403 });
  });
});

describe('PostsService drafts', () => {
  it('never approves a planned draft, even one made in an owner\u2019s name', async () => {
    const create = jest.fn().mockResolvedValue({ id: 'p1' });
    const tx = {
      post: { findUnique: jest.fn().mockResolvedValue(null), create, findFirst: jest.fn().mockResolvedValue(row()) },
      brand: { findUniqueOrThrow: jest.fn().mockResolvedValue({ timeZone: 'Asia/Kolkata' }) },
      postMedia: { deleteMany: jest.fn(), createMany: jest.fn() },
      postTarget: { deleteMany: jest.fn(), createMany: jest.fn() },
      postEvent: { create: jest.fn() },
      asset: { findMany: jest.fn().mockResolvedValue([{ id: 'a1', kind: 'image' }]) },
    } as unknown as TenantTx;
    const prisma = { withTenant: (_w: string, work: (t: TenantTx) => unknown) => work(tx) } as unknown as PrismaService;
    const profiles = { brandIdOf: jest.fn().mockResolvedValue('b1') } as unknown as BrandProfileService;
    const input = createPostSchema.parse({
      assetIds: ['00000000-0000-4000-8000-000000000001'],
      platforms: ['instagram'],
      schedule: { day: '2099-01-01', time: '18:00' },
    });
    (tx.asset.findMany as jest.Mock).mockResolvedValue([{ id: input.assetIds[0], kind: 'image' }]);

    await new PostsService(prisma, profiles, {} as EntitlementService).create(owner, input, 'plan:1', { source: 'planner', sourceId: 's1' });

    expect(create.mock.calls[0][0].data).toMatchObject({ approval: 'pending', source: 'planner', sourceId: 's1' });
  });
});
