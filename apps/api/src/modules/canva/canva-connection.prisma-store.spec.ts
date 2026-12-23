import type { PrismaService } from '@/infra/prisma';
import { PrismaCanvaConnectionStore } from './canva-connection.prisma-store';

const WS = '11111111-1111-4111-8111-111111111111';
const USER = '22222222-2222-4222-8222-222222222222';

// A stand-in for the transaction client. The query shapes are what these tests check. The database enforces
// row-level security and the atomic conditions; that needs a real PostgreSQL run and is not covered here.
function harness() {
  type Args = Record<string, unknown>;
  const canvaConnection = {
    findFirst: jest.fn<Promise<null>, [Args]>(async () => null),
    updateMany: jest.fn<Promise<{ count: number }>, [Args]>(async () => ({ count: 1 })),
    upsert: jest.fn<Promise<object>, [Args]>(async () => ({})),
    deleteMany: jest.fn<Promise<{ count: number }>, [Args]>(async () => ({ count: 0 })),
  };
  const withTenant = jest.fn(async (_ws: string, work: (tx: unknown) => unknown) => work({ canvaConnection }));
  const store = new PrismaCanvaConnectionStore({ withTenant } as unknown as PrismaService);
  return { store, withTenant, canvaConnection };
}

describe('PrismaCanvaConnectionStore', () => {
  it('runs every call inside the workspace tenant transaction', async () => {
    const { store, withTenant } = harness();
    await store.find(WS, USER);
    await store.endRefresh(WS, USER, { needsReconnect: false });
    await store.remove(WS, USER);
    expect(withTenant.mock.calls.map((call) => call[0])).toEqual([WS, WS, WS]);
  });

  it('finds the row only for this workspace and member', async () => {
    const { store, canvaConnection } = harness();
    await store.find(WS, USER);
    expect(canvaConnection.findFirst).toHaveBeenCalledWith({ where: { workspaceId: WS, userId: USER } });
  });

  it('claims the lease only when it is free or expired, and only for a connected row', async () => {
    const { store, canvaConnection } = harness();
    const now = new Date('2026-12-23T10:00:00Z');
    const leaseUntil = new Date('2026-12-23T10:00:30Z');
    await store.claimRefresh(WS, USER, now, leaseUntil);
    const args = argsOf(canvaConnection.updateMany, 0) as { where: Record<string, unknown>; data: Record<string, unknown> };
    expect(args.where).toEqual({
      workspaceId: WS,
      userId: USER,
      status: 'connected',
      OR: [{ refreshLeaseUntil: null }, { refreshLeaseUntil: { lt: now } }],
    });
    expect(args.data).toEqual({ refreshLeaseUntil: leaseUntil });
  });

  it('returns no claim when another instance holds the lease', async () => {
    const { store, canvaConnection } = harness();
    canvasCount(canvaConnection, 0);
    await expect(store.claimRefresh(WS, USER, new Date(), new Date())).resolves.toBeNull();
    expect(canvaConnection.findFirst).not.toHaveBeenCalled();
  });

  it('commits only when the version still matches, and bumps it', async () => {
    const { store, canvaConnection } = harness();
    canvasCount(canvaConnection, 1);
    const ok = await store.commitRefresh(WS, USER, 4, {
      encryptedAccessToken: 'a',
      encryptedRefreshToken: 'r',
      accessExpiresAt: new Date('2026-12-23T11:00:00Z'),
    });
    expect(ok).toBe(true);
    const args = argsOf(canvaConnection.updateMany, 0) as { where: Record<string, unknown>; data: Record<string, unknown> };
    expect(args.where).toEqual({ workspaceId: WS, userId: USER, tokenVersion: 4 });
    expect(args.data).toMatchObject({ tokenVersion: { increment: 1 }, refreshLeaseUntil: null });
  });

  it('reports a lost commit when no row matched the version', async () => {
    const { store, canvaConnection } = harness();
    canvasCount(canvaConnection, 0);
    await expect(
      store.commitRefresh(WS, USER, 4, { encryptedAccessToken: 'a', encryptedRefreshToken: 'r', accessExpiresAt: new Date() }),
    ).resolves.toBe(false);
  });

  it('marks needs_reconnect only when asked, and always releases the lease', async () => {
    const { store, canvaConnection } = harness();
    await store.endRefresh(WS, USER, { needsReconnect: false });
    expect((argsOf(canvaConnection.updateMany, 0) as { data: unknown }).data).toEqual({ refreshLeaseUntil: null });
    await store.endRefresh(WS, USER, { needsReconnect: true });
    expect((argsOf(canvaConnection.updateMany, 1) as { data: unknown }).data).toEqual({ refreshLeaseUntil: null, status: 'needs_reconnect' });
  });

  it('creates on first connect and bumps the version on reconnect', async () => {
    const { store, canvaConnection } = harness();
    await store.save({
      workspaceId: WS,
      userId: USER,
      encryptedAccessToken: 'a',
      encryptedRefreshToken: 'r',
      accessExpiresAt: new Date(),
      scopes: ['asset:read'],
      connectedAt: new Date(),
    });
    const args = argsOf(canvaConnection.upsert, 0) as { where: unknown; create: Record<string, unknown>; update: Record<string, unknown> };
    expect(args.where).toEqual({ workspaceId_userId: { workspaceId: WS, userId: USER } });
    expect(args.create).toMatchObject({ tokenVersion: 0, refreshLeaseUntil: null, status: 'connected' });
    expect(args.update).toMatchObject({ tokenVersion: { increment: 1 }, refreshLeaseUntil: null });
  });
});

// The first argument of a call, as a plain object. Undefined arguments are reported by the assertion, not by a crash.
function argsOf(mock: jest.Mock, call: number): Record<string, unknown> {
  return (mock.mock.calls[call]?.[0] ?? {}) as Record<string, unknown>;
}

// Sets the row count the mocked updateMany returns.
function canvasCount(mock: { updateMany: jest.Mock }, count: number) {
  mock.updateMany.mockResolvedValueOnce({ count });
}
