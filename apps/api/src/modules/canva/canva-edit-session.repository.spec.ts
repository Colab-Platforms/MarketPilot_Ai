import type { PrismaService, TenantTx } from '@/infra/prisma';
import { CanvaEditSessionRepository, SESSION_PAGE_SIZE } from './canva-edit-session.repository';

const owner = { workspaceId: 'w1', userId: 'u1' };
const sessionId = 'a0000000-0000-4000-8000-000000000001';

function setup() {
  const canvaEditSession = {
    findFirst: jest.fn().mockResolvedValue(null),
    findMany: jest.fn().mockResolvedValue([]),
    create: jest.fn(),
    updateMany: jest.fn().mockResolvedValue({ count: 1 }),
  };
  const tx = { canvaEditSession } as unknown as TenantTx;
  const prisma = {
    withTenant: jest.fn((_workspaceId: string, work: (t: TenantTx) => unknown) => work(tx)),
  } as unknown as PrismaService;
  return { repository: new CanvaEditSessionRepository(prisma), canvaEditSession, prisma };
}

describe('CanvaEditSessionRepository: every query names the workspace and the owner', () => {
  it('runs each read and write inside the tenant transaction for the workspace', async () => {
    const { repository, prisma } = setup();
    await repository.findOwnSession(owner, sessionId);
    await repository.findOwnSessionByKey(owner, 'k1');
    await repository.listOwnSessions(owner, null);
    expect(prisma.withTenant).toHaveBeenCalledTimes(3);
    expect(prisma.withTenant).toHaveBeenCalledWith('w1', expect.any(Function));
  });

  it('finds a session only by ID inside the owner’s workspace and owner', async () => {
    const { repository, canvaEditSession } = setup();
    await repository.findOwnSession(owner, sessionId);
    expect(canvaEditSession.findFirst).toHaveBeenCalledWith({
      where: { id: sessionId, workspaceId: 'w1', userId: 'u1' },
    });
  });

  it('finds an idempotent retry only for the same owner', async () => {
    const { repository, canvaEditSession } = setup();
    await repository.findOwnSessionByKey(owner, 'k1');
    expect(canvaEditSession.findFirst).toHaveBeenCalledWith({
      where: { idempotencyKey: 'k1', workspaceId: 'w1', userId: 'u1' },
    });
  });

  it('lists only the owner’s sessions, newest first, one page at a time', async () => {
    const { repository, canvaEditSession } = setup();
    await repository.listOwnSessions(owner, null);
    expect(canvaEditSession.findMany).toHaveBeenCalledWith({
      where: { workspaceId: 'w1', userId: 'u1' },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: SESSION_PAGE_SIZE + 1,
    });
  });

  it('continues a list after the cursor without dropping the owner filter', async () => {
    const { repository, canvaEditSession } = setup();
    const createdAt = new Date('2026-12-20T00:00:00.000Z');
    await repository.listOwnSessions(owner, { createdAt, id: sessionId });
    const args = canvaEditSession.findMany.mock.calls[0]?.[0] as { where: Record<string, unknown> };
    expect(args.where).toMatchObject({ workspaceId: 'w1', userId: 'u1' });
    expect(args.where.OR).toEqual([{ createdAt: { lt: createdAt } }, { createdAt, id: { lt: sessionId } }]);
  });

  it('creates a session for the owner given by the caller, not for a user named in the input', async () => {
    const { repository, canvaEditSession } = setup();
    canvaEditSession.create.mockResolvedValue({
      id: sessionId,
      workspaceId: 'w1',
      userId: 'u1',
      sourceAssetId: 'p1',
      canvaAssetId: 'ca1',
      canvaDesignId: 'd1',
      status: 'active',
      linkValidUntil: new Date(),
      idempotencyKey: 'k1',
      lastOpenedAt: null,
      removedAt: null,
      createdAt: new Date(),
    });
    await repository.createOwnSession(owner, {
      sourceAssetId: 'p1',
      canvaAssetId: 'ca1',
      canvaDesignId: 'd1',
      idempotencyKey: 'k1',
      linkValidUntil: new Date(),
    });
    expect(canvaEditSession.create.mock.calls[0]?.[0]).toMatchObject({
      data: expect.objectContaining({ workspaceId: 'w1', userId: 'u1', status: 'active' }),
    });
  });

  it('records a reopen only for the owner’s active session', async () => {
    const { repository, canvaEditSession } = setup();
    const now = new Date();
    await repository.touchOwnSession(owner, sessionId, now, now);
    expect(canvaEditSession.updateMany).toHaveBeenCalledWith({
      where: { id: sessionId, workspaceId: 'w1', userId: 'u1', status: 'active' },
      data: { lastOpenedAt: now, linkValidUntil: now },
    });
  });

  it('marks unavailable only the owner’s active session', async () => {
    const { repository, canvaEditSession } = setup();
    await repository.markOwnSessionUnavailable(owner, sessionId);
    expect(canvaEditSession.updateMany).toHaveBeenCalledWith({
      where: { id: sessionId, workspaceId: 'w1', userId: 'u1', status: 'active' },
      data: { status: 'unavailable' },
    });
  });

  it('removes only the owner’s session, and reports whether it changed', async () => {
    const { repository, canvaEditSession } = setup();
    const now = new Date();
    await expect(repository.markOwnSessionRemoved(owner, sessionId, now)).resolves.toBe(true);
    expect(canvaEditSession.updateMany).toHaveBeenCalledWith({
      where: { id: sessionId, workspaceId: 'w1', userId: 'u1', status: { not: 'removed' } },
      data: { status: 'removed', removedAt: now },
    });
    canvaEditSession.updateMany.mockResolvedValueOnce({ count: 0 });
    await expect(repository.markOwnSessionRemoved(owner, sessionId, now)).resolves.toBe(false);
  });
});
