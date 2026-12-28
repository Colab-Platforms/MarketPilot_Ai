import { ErrorCode } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { CanvaApiError, type CanvaApiClient } from './canva-api.client';
import type { CanvaConnectionService } from './canva-connection.service';
import { CanvaEditSessionService, LINK_ESTIMATE_DAYS } from './canva-edit-session.service';
import type { CanvaEditSessionRepository, SessionOwner, StoredCanvaSession } from './canva-edit-session.repository';

const TOKEN = 'canva-token-that-must-never-appear';
const OWNER = { workspaceId: 'w1', userId: 'owner-1', role: 'owner' as const };
const OTHER_MEMBER = { workspaceId: 'w1', userId: 'member-2', role: 'creator' as const };
const ADMIN = { workspaceId: 'w1', userId: 'admin-3', role: 'admin' as const };
const OTHER_WORKSPACE = { workspaceId: 'w2', userId: 'owner-1', role: 'owner' as const };
const SESSION_ID = 'a0000000-0000-4000-8000-000000000001';

function session(overrides: Partial<StoredCanvaSession> = {}): StoredCanvaSession {
  return {
    id: SESSION_ID,
    workspaceId: 'w1',
    userId: 'owner-1',
    sourceAssetId: null,
    resultAssetId: null,
    saveLeaseToken: null,
    saveLeaseUntil: null,
    canvaAssetId: 'canva-asset',
    canvaDesignId: 'design-secret-1',
    status: 'active',
    linkValidUntil: new Date(Date.now() + 1_000_000),
    idempotencyKey: 'k1',
    lastOpenedAt: null,
    removedAt: null,
    createdAt: new Date('2026-12-20T00:00:00.000Z'),
    ...overrides,
  };
}

// An in-memory stand-in with the same owner rule as the Prisma repository: every lookup needs the workspace AND the
// owner, so the tests below exercise the real access rule rather than a fixed answer.
function fakeRepository(rows: StoredCanvaSession[]) {
  const matches = (owner: SessionOwner, id: string) =>
    rows.find((row) => row.id === id && row.workspaceId === owner.workspaceId && row.userId === owner.userId);
  return {
    rows,
    findOwnSession: jest.fn(async (owner: SessionOwner, id: string) => matches(owner, id) ?? null),
    listOwnSessions: jest.fn(async (owner: SessionOwner, after: { createdAt: Date; id: string } | null) =>
      rows
        .filter((row) => row.workspaceId === owner.workspaceId && row.userId === owner.userId)
        .filter((row) => !after || row.createdAt < after.createdAt || (row.createdAt.getTime() === after.createdAt.getTime() && row.id < after.id))
        .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || (a.id < b.id ? 1 : -1))
        .slice(0, 51),
    ),
    touchOwnSession: jest.fn(async (owner: SessionOwner, id: string, now: Date, validUntil: Date) => {
      const row = matches(owner, id);
      if (row && row.status === 'active') Object.assign(row, { lastOpenedAt: now, linkValidUntil: validUntil });
    }),
    markOwnSessionUnavailable: jest.fn(async (owner: SessionOwner, id: string) => {
      const row = matches(owner, id);
      if (row && row.status === 'active') row.status = 'unavailable';
    }),
    markOwnSessionRemoved: jest.fn(async (owner: SessionOwner, id: string, now: Date) => {
      const row = matches(owner, id);
      if (!row || row.status === 'removed') return false;
      Object.assign(row, { status: 'removed', removedAt: now });
      return true;
    }),
  };
}

function setup(rows: StoredCanvaSession[] = [session()]) {
  const repository = fakeRepository(rows);
  const connections = { accessToken: jest.fn().mockResolvedValue(TOKEN) };
  const canva = { getDesignEditUrl: jest.fn().mockResolvedValue('https://www.canva.com/design/d1/edit?fresh=1') };
  const service = new CanvaEditSessionService(
    repository as unknown as CanvaEditSessionRepository,
    connections as unknown as CanvaConnectionService,
    canva as unknown as CanvaApiClient,
  );
  return { service, repository, connections, canva };
}

async function failureOf(work: Promise<unknown>): Promise<DomainError> {
  try {
    await work;
  } catch (error) {
    if (error instanceof DomainError) return error;
    throw error;
  }
  throw new Error('expected the call to fail');
}

describe('owner isolation', () => {
  it('another member cannot open the owner’s session, and Canva is never asked', async () => {
    const { service, canva } = setup();
    const error = await failureOf(service.open(OTHER_MEMBER, SESSION_ID));
    expect(error).toMatchObject({ status: 404 });
    expect(canva.getDesignEditUrl).not.toHaveBeenCalled();
  });

  it('another member cannot remove the owner’s session, and the row is unchanged', async () => {
    const rows = [session()];
    const { service } = setup(rows);
    expect(await failureOf(service.remove(OTHER_MEMBER, SESSION_ID))).toMatchObject({ status: 404 });
    expect(rows[0]?.status).toBe('active');
  });

  it('a workspace admin cannot open or remove another member’s session', async () => {
    const rows = [session()];
    const { service, canva } = setup(rows);
    expect(await failureOf(service.open(ADMIN, SESSION_ID))).toMatchObject({ status: 404 });
    expect(await failureOf(service.remove(ADMIN, SESSION_ID))).toMatchObject({ status: 404 });
    expect(canva.getDesignEditUrl).not.toHaveBeenCalled();
    expect(rows[0]?.status).toBe('active');
  });

  it('a caller in another workspace cannot reach the session by its ID', async () => {
    const { service } = setup();
    expect(await failureOf(service.open(OTHER_WORKSPACE, SESSION_ID))).toMatchObject({ status: 404 });
  });

  it('a member never sees another member’s session in the list', async () => {
    const rows = [session(), session({ id: 'a0000000-0000-4000-8000-000000000002', userId: 'member-2' })];
    const { service } = setup(rows);
    const list = await service.list(OTHER_MEMBER, undefined);
    expect(list.items.map((item) => item.id)).toEqual(['a0000000-0000-4000-8000-000000000002']);
  });
});

describe('open', () => {
  it('asks Canva for a fresh link with the owner’s token, records the reopen, and returns the link', async () => {
    const rows = [session()];
    const { service, canva, connections } = setup(rows);
    const before = Date.now();
    await expect(service.open(OWNER, SESSION_ID)).resolves.toEqual({
      editUrl: expect.stringMatching(/^https:\/\/www\.canva\.com\/design\/d1\/edit\?fresh=1&target_state=[A-Za-z0-9_-]+$/),
    });
    expect(connections.accessToken).toHaveBeenCalledWith(OWNER);
    expect(canva.getDesignEditUrl).toHaveBeenCalledWith(TOKEN, 'design-secret-1');
    expect(rows[0]?.lastOpenedAt).toBeInstanceOf(Date);
    const estimate = rows[0]?.linkValidUntil.getTime() ?? 0;
    expect(estimate).toBeGreaterThanOrEqual(before + LINK_ESTIMATE_DAYS * 24 * 60 * 60 * 1000 - 1000);
  });

  it('a removed session is not found', async () => {
    const { service, canva } = setup([session({ status: 'removed', removedAt: new Date() })]);
    expect(await failureOf(service.open(OWNER, SESSION_ID))).toMatchObject({ status: 404 });
    expect(canva.getDesignEditUrl).not.toHaveBeenCalled();
  });

  it('an unavailable session returns 410 without asking Canva', async () => {
    const { service, canva } = setup([session({ status: 'unavailable' })]);
    expect(await failureOf(service.open(OWNER, SESSION_ID))).toMatchObject({ status: 410 });
    expect(canva.getDesignEditUrl).not.toHaveBeenCalled();
  });

  it('marks the session unavailable only when Canva says the design is not found', async () => {
    const rows = [session()];
    const { service, canva } = setup(rows);
    canva.getDesignEditUrl.mockRejectedValue(new CanvaApiError('rejected', 404, 'design_not_found'));
    expect(await failureOf(service.open(OWNER, SESSION_ID))).toMatchObject({ status: 410 });
    expect(rows[0]?.status).toBe('unavailable');
  });

  it('does not mark the session unavailable for a 404 with another code', async () => {
    const rows = [session()];
    const { service, canva } = setup(rows);
    canva.getDesignEditUrl.mockRejectedValue(new CanvaApiError('rejected', 404, 'asset_not_found'));
    expect((await failureOf(service.open(OWNER, SESSION_ID))).status).toBe(502);
    expect(rows[0]?.status).toBe('active');
  });

  it.each([
    ['rate limit', new CanvaApiError('rate_limited', 429), 429],
    ['network failure', new CanvaApiError('unreachable', null), 502],
    ['server error', new CanvaApiError('rejected', 500), 502],
    ['token rejected', new CanvaApiError('rejected', 401), 409],
  ])('%s leaves the session active', async (_label, cause, status) => {
    const rows = [session()];
    const { service, canva } = setup(rows);
    canva.getDesignEditUrl.mockRejectedValue(cause);
    expect((await failureOf(service.open(OWNER, SESSION_ID))).status).toBe(status);
    expect(rows[0]?.status).toBe('active');
  });

  it('a permission refusal from Canva returns 409 and leaves the status alone', async () => {
    const rows = [session()];
    const { service, canva } = setup(rows);
    canva.getDesignEditUrl.mockRejectedValue(new CanvaApiError('rejected', 403, 'permission_denied'));
    const error = await failureOf(service.open(OWNER, SESSION_ID));
    expect(error).toMatchObject({ status: 409 });
    expect(error.message).toContain('no longer have access');
    expect(rows[0]?.status).toBe('active');
  });

  it('a missing or expired Canva connection stops before any Canva call', async () => {
    const { service, connections, canva } = setup();
    connections.accessToken.mockRejectedValue(new DomainError(ErrorCode.Conflict, 'Reconnect Canva to continue', 409));
    expect((await failureOf(service.open(OWNER, SESSION_ID))).status).toBe(409);
    expect(canva.getDesignEditUrl).not.toHaveBeenCalled();
  });

  it('errors never contain the token or the design ID', async () => {
    const { service, canva } = setup();
    canva.getDesignEditUrl.mockRejectedValue(new CanvaApiError('unreachable', null));
    const error = await failureOf(service.open(OWNER, SESSION_ID));
    expect(error.message).not.toContain(TOKEN);
    expect(error.message).not.toContain('design-secret-1');
  });
});

describe('remove', () => {
  it('marks the owner’s session removed and does not call Canva', async () => {
    const rows = [session()];
    const { service, canva } = setup(rows);
    await expect(service.remove(OWNER, SESSION_ID)).resolves.toBeUndefined();
    expect(rows[0]?.status).toBe('removed');
    expect(rows[0]?.removedAt).toBeInstanceOf(Date);
    expect(canva.getDesignEditUrl).not.toHaveBeenCalled();
  });

  it('removing a session that is already removed succeeds without changing it', async () => {
    const removedAt = new Date('2026-12-21T00:00:00.000Z');
    const rows = [session({ status: 'removed', removedAt })];
    const { service } = setup(rows);
    await expect(service.remove(OWNER, SESSION_ID)).resolves.toBeUndefined();
    expect(rows[0]?.removedAt).toEqual(removedAt);
  });

  it('a session that does not exist for this owner is not found', async () => {
    const { service } = setup([]);
    expect(await failureOf(service.remove(OWNER, SESSION_ID))).toMatchObject({ status: 404 });
  });
});

describe('list', () => {
  it('returns the owner’s sessions without the Canva design ID', async () => {
    const { service } = setup([session({ sourceAssetId: 'picture-1' })]);
    const list = await service.list(OWNER, undefined);
    expect(list.items).toHaveLength(1);
    expect(list.items[0]).toEqual({
      id: SESSION_ID,
      status: 'active',
      assetId: 'picture-1',
      createdAt: '2026-12-20T00:00:00.000Z',
      linkValidUntil: expect.any(String),
      resultAssetId: null,
      lastOpenedAt: null,
      removedAt: null,
    });
    expect(JSON.stringify(list)).not.toContain('design-secret-1');
    expect(list.nextCursor).toBeNull();
  });

  it('pages newest first, with an opaque cursor that returns the next page', async () => {
    const rows = Array.from({ length: 51 }, (_, index) =>
      session({
        id: `a0000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
        createdAt: new Date(Date.UTC(2026, 11, 1, 0, 0, index)),
      }),
    );
    const { service } = setup(rows);
    const first = await service.list(OWNER, undefined);
    expect(first.items).toHaveLength(50);
    expect(first.nextCursor).not.toBeNull();
    const second = await service.list(OWNER, first.nextCursor ?? undefined);
    expect(second.items.map((item) => item.id)).toEqual([rows[0]?.id]);
    expect(second.nextCursor).toBeNull();
  });

  it('rejects a malformed cursor', async () => {
    const { service } = setup();
    expect(await failureOf(service.list(OWNER, 'not-a-cursor'))).toMatchObject({ status: 400 });
  });
});
