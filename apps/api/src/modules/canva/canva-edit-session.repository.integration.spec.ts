import { randomUUID } from 'node:crypto';
import { PrismaService } from '@/infra/prisma';
import { CanvaEditSessionRepository, type SaveLimits } from './canva-edit-session.repository';

// Runs only against an isolated local test database (TEST_DATABASE_URL on localhost). Without it, the suite is skipped,
// so a normal test run never touches a shared or hosted database.
const testUrl = process.env.TEST_DATABASE_URL;
const describeDb = testUrl ? describe : describe.skip;

const LIMITS: SaveLimits = { perUserPerHour: 20, perWorkspacePerDay: 100 };
const LEASE_MS = 5 * 60 * 1000;

describeDb('CanvaEditSessionRepository (isolated database)', () => {
  let prisma: PrismaService;
  let repo: CanvaEditSessionRepository;
  let workspaceId: string;
  let ownerId: string;
  let memberId: string;
  let brandId: string;
  let sourceAssetId: string;

  beforeAll(async () => {
    const url = new URL(testUrl ?? '');
    if (url.hostname !== '127.0.0.1' && url.hostname !== 'localhost') {
      throw new Error('TEST_DATABASE_URL must point at a local test database');
    }
    process.env.DATABASE_URL = testUrl;
    prisma = new PrismaService();
    await prisma.$connect();
    repo = new CanvaEditSessionRepository(prisma);
  });

  beforeEach(async () => {
    workspaceId = randomUUID();
    ownerId = randomUUID();
    memberId = randomUUID();
    brandId = randomUUID();
    await prisma.workspace.create({ data: { id: workspaceId, name: 'Repository test' } });
    await prisma.user.create({ data: { id: ownerId, email: `${ownerId}@example.invalid`, name: 'Owner' } });
    await prisma.user.create({ data: { id: memberId, email: `${memberId}@example.invalid`, name: 'Member' } });
    await prisma.membership.create({ data: { workspaceId, userId: ownerId, role: 'owner' } });
    await prisma.membership.create({ data: { workspaceId, userId: memberId, role: 'creator' } });
    await prisma.brand.create({ data: { id: brandId, workspaceId, name: 'Brand' } });
    const source = await prisma.asset.create({
      data: { workspaceId, brandId, kind: 'image', source: 'upload', url: `https://res.cloudinary.com/x/${randomUUID()}.jpg` },
    });
    sourceAssetId = source.id;
  });

  afterEach(async () => {
    await prisma.workspace.delete({ where: { id: workspaceId } });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  const owner = () => ({ workspaceId, userId: ownerId });

  async function newSession(userId = ownerId) {
    const session = await repo.createOwnSession(
      { workspaceId, userId },
      {
        sourceAssetId,
        canvaAssetId: 'canva-asset',
        canvaDesignId: `design-${randomUUID()}`,
        idempotencyKey: randomUUID(),
        linkValidUntil: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    );
    return session.id;
  }

  async function savedCopy(createdByUserId: string, deleted = false) {
    return prisma.asset.create({
      data: {
        workspaceId,
        brandId,
        createdByUserId,
        kind: 'image',
        source: 'canva',
        url: `https://res.cloudinary.com/x/${randomUUID()}.png`,
        mediaType: 'image/png',
        deletedAt: deleted ? new Date() : null,
      },
    });
  }

  it('reserves a save by taking the lease, and refuses a second save while the lease is held', async () => {
    const sessionId = await newSession();
    const now = new Date();
    const first = await repo.reserveOwnSave(owner(), sessionId, now, { token: 't1', until: new Date(now.getTime() + LEASE_MS) }, LIMITS);
    const second = await repo.reserveOwnSave(owner(), sessionId, now, { token: 't2', until: new Date(now.getTime() + LEASE_MS) }, LIMITS);
    expect(first).toEqual({ kind: 'reserved' });
    expect(second).toEqual({ kind: 'busy' });
    expect((await repo.findOwnSession(owner(), sessionId))?.saveLeaseToken).toBe('t1');
  });

  it('takes over an expired lease, and the earlier holder can no longer record its copy', async () => {
    const sessionId = await newSession();
    const now = new Date();
    await repo.reserveOwnSave(owner(), sessionId, now, { token: 'old', until: new Date(now.getTime() - 1000) }, LIMITS);
    const later = new Date(now.getTime() + 1000);
    const taken = await repo.reserveOwnSave(owner(), sessionId, later, { token: 'new', until: new Date(later.getTime() + LEASE_MS) }, LIMITS);
    expect(taken).toEqual({ kind: 'reserved' });
    const copy = await savedCopy(ownerId);
    expect(await repo.recordOwnSaveResult(owner(), sessionId, 'old', copy.id)).toBe(false);
    expect(await repo.recordOwnSaveResult(owner(), sessionId, 'new', copy.id)).toBe(true);
    const stored = await repo.findOwnSession(owner(), sessionId);
    expect(stored?.resultAssetId).toBe(copy.id);
    expect(stored?.saveLeaseToken).toBeNull();
  });

  it('never reserves a session for another member of the workspace', async () => {
    const sessionId = await newSession();
    const now = new Date();
    const outcome = await repo.reserveOwnSave(
      { workspaceId, userId: memberId },
      sessionId,
      now,
      { token: 'intruder', until: new Date(now.getTime() + LEASE_MS) },
      LIMITS,
    );
    expect(outcome).toEqual({ kind: 'not_found' });
    expect((await repo.findOwnSession(owner(), sessionId))?.saveLeaseToken).toBeNull();
  });

  it('reports the live copy on a repeat, and allows a new save once that copy has been deleted', async () => {
    const sessionId = await newSession();
    const copy = await savedCopy(ownerId);
    await repo.reserveOwnSave(owner(), sessionId, new Date(), { token: 't1', until: new Date(Date.now() + LEASE_MS) }, LIMITS);
    await repo.recordOwnSaveResult(owner(), sessionId, 't1', copy.id);

    const now = new Date();
    expect(await repo.reserveOwnSave(owner(), sessionId, now, { token: 't2', until: new Date(now.getTime() + LEASE_MS) }, LIMITS)).toEqual({
      kind: 'already_saved',
      assetId: copy.id,
    });

    await prisma.asset.update({ where: { id: copy.id }, data: { deletedAt: new Date() } });
    expect(await repo.reserveOwnSave(owner(), sessionId, now, { token: 't3', until: new Date(now.getTime() + LEASE_MS) }, LIMITS)).toEqual({
      kind: 'reserved',
    });
  });

  it('counts removed copies toward the hourly limit, so deleting a copy does not free a place', async () => {
    const sessionId = await newSession();
    const tight: SaveLimits = { perUserPerHour: 2, perWorkspacePerDay: 100 };
    const a = await savedCopy(ownerId);
    await savedCopy(ownerId, true);
    await prisma.asset.update({ where: { id: a.id }, data: { deletedAt: new Date() } });
    expect(
      await repo.reserveOwnSave(owner(), sessionId, new Date(), { token: 't', until: new Date(Date.now() + LEASE_MS) }, tight),
    ).toEqual({ kind: 'user_limit' });
  });

  it('counts the leases of saves still running, so parallel saves cannot pass a limit together', async () => {
    const first = await newSession(ownerId);
    const second = await newSession(memberId);
    const tight: SaveLimits = { perUserPerHour: 100, perWorkspacePerDay: 1 };
    const now = new Date();
    const [a, b] = await Promise.all([
      repo.reserveOwnSave({ workspaceId, userId: ownerId }, first, now, { token: 'a', until: new Date(now.getTime() + LEASE_MS) }, tight),
      repo.reserveOwnSave({ workspaceId, userId: memberId }, second, now, { token: 'b', until: new Date(now.getTime() + LEASE_MS) }, tight),
    ]);
    const outcomes = [a.kind, b.kind].sort();
    expect(outcomes).toEqual(['reserved', 'workspace_limit']);
  });

  it('counts saved copies from every member against the workspace daily limit', async () => {
    const sessionId = await newSession(ownerId);
    await savedCopy(memberId);
    const tight: SaveLimits = { perUserPerHour: 100, perWorkspacePerDay: 1 };
    expect(
      await repo.reserveOwnSave(owner(), sessionId, new Date(), { token: 't', until: new Date(Date.now() + LEASE_MS) }, tight),
    ).toEqual({ kind: 'workspace_limit' });
  });

  it('records the copy only for the holder, and releases only the holder\'s own lease', async () => {
    const sessionId = await newSession();
    const copy = await savedCopy(ownerId);
    const now = new Date();
    await repo.reserveOwnSave(owner(), sessionId, now, { token: 'mine', until: new Date(now.getTime() + LEASE_MS) }, LIMITS);

    await repo.releaseOwnSaveLease(owner(), sessionId, 'someone-else');
    expect((await repo.findOwnSession(owner(), sessionId))?.saveLeaseToken).toBe('mine');

    await repo.releaseOwnSaveLease(owner(), sessionId, 'mine');
    expect((await repo.findOwnSession(owner(), sessionId))?.saveLeaseToken).toBeNull();
    expect(await repo.recordOwnSaveResult(owner(), sessionId, 'mine', copy.id)).toBe(false);
  });
});
