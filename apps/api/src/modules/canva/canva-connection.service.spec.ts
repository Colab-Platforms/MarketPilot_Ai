import { randomBytes } from 'node:crypto';
import type { ConfigService } from '@nestjs/config';
import { DomainError } from '@/common';
import type { Env } from '@/config';
import { CanvaConnectionService, type CanvaActor } from './canva-connection.service';
import { CanvaFlowSigner } from './canva-flow';
import { CanvaOAuthError, type CanvaOAuthClient, type CanvaTokens } from './canva-oauth.client';
import { CanvaTokenCipher } from './canva-token-cipher';
import type { CanvaConnectionStore, NewCanvaConnection, RotatedTokens, StoredCanvaConnection } from './canva-connection.store';

const KEY = randomBytes(32).toString('base64');
const SECRET = 'c'.repeat(40);
const WS = '11111111-1111-4111-8111-111111111111';
const OTHER_WS = '33333333-3333-4333-8333-333333333333';
const USER = '22222222-2222-4222-8222-222222222222';
const actor: CanvaActor = { workspaceId: WS, userId: USER, role: 'creator' };
const timing = { leaseMs: 1_000, pollMs: 5, maxWaitMs: 200 };

// Behaves like the database store: a claim needs no unexpired lease, a commit needs the same version.
class MemoryStore implements CanvaConnectionStore {
  readonly available = true;
  rows = new Map<string, StoredCanvaConnection>();
  private key(workspaceId: string, userId: string) {
    return `${workspaceId}:${userId}`;
  }
  async find(workspaceId: string, userId: string) {
    const row = this.rows.get(this.key(workspaceId, userId));
    return row ? { ...row } : null;
  }
  async save(connection: NewCanvaConnection) {
    const key = this.key(connection.workspaceId, connection.userId);
    const existing = this.rows.get(key);
    this.rows.set(key, {
      ...connection,
      status: 'connected',
      tokenVersion: existing ? existing.tokenVersion + 1 : 0,
      refreshLeaseUntil: null,
    });
  }
  async claimRefresh(workspaceId: string, userId: string, now: Date, leaseUntil: Date) {
    const row = this.rows.get(this.key(workspaceId, userId));
    if (!row || row.status !== 'connected') return null;
    if (row.refreshLeaseUntil && row.refreshLeaseUntil >= now) return null;
    row.refreshLeaseUntil = leaseUntil;
    return { tokenVersion: row.tokenVersion, encryptedRefreshToken: row.encryptedRefreshToken };
  }
  async commitRefresh(workspaceId: string, userId: string, expectedVersion: number, tokens: RotatedTokens) {
    const row = this.rows.get(this.key(workspaceId, userId));
    if (!row || row.tokenVersion !== expectedVersion) return false;
    Object.assign(row, tokens, { tokenVersion: row.tokenVersion + 1, refreshLeaseUntil: null });
    return true;
  }
  async endRefresh(workspaceId: string, userId: string, outcome: { needsReconnect: boolean }) {
    const row = this.rows.get(this.key(workspaceId, userId));
    if (!row) return;
    row.refreshLeaseUntil = null;
    if (outcome.needsReconnect) row.status = 'needs_reconnect';
  }
  async remove(workspaceId: string, userId: string) {
    this.rows.delete(this.key(workspaceId, userId));
  }
}

const tokens = (n: number): CanvaTokens => ({ accessToken: `access-${n}`, refreshToken: `refresh-${n}`, expiresAt: new Date(Date.now() + 3600_000) });

function fakeOAuth(overrides: Partial<Record<'refresh' | 'exchangeCode' | 'revoke', jest.Mock>> = {}) {
  return {
    enabled: true,
    authorizeUrl: jest.fn(() => 'https://www.canva.com/api/oauth/authorize?x=1'),
    exchangeCode: overrides.exchangeCode ?? jest.fn(async () => tokens(1)),
    // A short delay so parallel callers really do overlap.
    refresh: overrides.refresh ?? jest.fn(async () => (await new Promise((r) => setTimeout(r, 20)), tokens(2))),
    revoke: overrides.revoke ?? jest.fn(async () => undefined),
  } as unknown as CanvaOAuthClient & Record<string, jest.Mock>;
}

function build(oauth = fakeOAuth(), store = new MemoryStore(), refreshTiming = timing) {
  const config = { get: (k: string) => (k === 'CANVA_TOKEN_ENCRYPTION_KEY' ? KEY : k === 'JWT_ACCESS_SECRET' ? SECRET : undefined) } as unknown as ConfigService<Env, true>;
  const cipher = new CanvaTokenCipher(config);
  const flows = new CanvaFlowSigner(config);
  const make = () => new CanvaConnectionService(oauth, flows, cipher, store, refreshTiming);
  return { service: make(), otherInstance: make(), oauth, store, cipher, flows };
}

async function seedExpired(store: MemoryStore, cipher: CanvaTokenCipher, extra: Partial<StoredCanvaConnection> = {}) {
  await store.save({
    workspaceId: WS,
    userId: USER,
    encryptedAccessToken: cipher.encrypt('old-access'),
    encryptedRefreshToken: cipher.encrypt('refresh-old'),
    accessExpiresAt: new Date(Date.now() - 1000),
    scopes: [],
    connectedAt: new Date(),
  });
  Object.assign(store.rows.get(`${WS}:${USER}`)!, extra);
}

describe('CanvaConnectionService: connection', () => {
  it('reports none before connecting, and unavailable without storage', async () => {
    const { service, store } = build();
    await expect(service.status(actor)).resolves.toEqual({ available: true, status: 'none', connectedAt: null });
    const off = build(fakeOAuth(), Object.assign(new MemoryStore(), { available: false }));
    await expect(off.service.status(actor)).resolves.toMatchObject({ available: false, status: 'none' });
    await expect(off.service.begin(actor)).rejects.toMatchObject({ status: 503 });
    expect(store.rows.size).toBe(0);
  });

  it('lets creators and above start a connection, and refuses other roles', async () => {
    const { service } = build();
    await expect(service.begin({ ...actor, role: 'client' })).rejects.toBeInstanceOf(DomainError);
    const started = await service.begin(actor);
    expect(started.url).toContain('https://');
    expect(started.cookie.split('.')).toHaveLength(3);
  });

  it('stores the tokens encrypted, never as plain text', async () => {
    const { service, store, cipher } = build();
    await service.complete('code-1', { state: 's', verifier: 'v', workspaceId: WS, userId: USER });
    const row = await store.find(WS, USER);
    expect(row?.status).toBe('connected');
    expect(row?.encryptedRefreshToken).not.toContain('refresh-1');
    expect(cipher.decrypt(row!.encryptedRefreshToken)).toBe('refresh-1');
  });

  it('bumps the version on reconnect, so an older refresh cannot commit over it', async () => {
    const { service, store } = build();
    await service.complete('code-1', { state: 's', verifier: 'v', workspaceId: WS, userId: USER });
    const first = (await store.find(WS, USER))!.tokenVersion;
    await service.complete('code-2', { state: 's', verifier: 'v', workspaceId: WS, userId: USER });
    expect((await store.find(WS, USER))!.tokenVersion).toBe(first + 1);
  });
});

describe('CanvaConnectionService: refresh lease', () => {
  it('returns the stored token while it is fresh, without calling Canva', async () => {
    const { service, oauth, store, cipher } = build();
    await store.save({ workspaceId: WS, userId: USER, encryptedAccessToken: cipher.encrypt('fresh'), encryptedRefreshToken: cipher.encrypt('r'), accessExpiresAt: new Date(Date.now() + 3600_000), scopes: [], connectedAt: new Date() });
    await expect(service.accessToken(actor)).resolves.toBe('fresh');
    expect(oauth.refresh).not.toHaveBeenCalled();
  });

  it('refreshes near expiry and stores the rotated refresh token', async () => {
    const { service, oauth, store, cipher } = build();
    await seedExpired(store, cipher);
    await expect(service.accessToken(actor)).resolves.toBe('access-2');
    expect(oauth.refresh).toHaveBeenCalledWith('refresh-old');
    expect(cipher.decrypt((await store.find(WS, USER))!.encryptedRefreshToken)).toBe('refresh-2');
    expect((await store.find(WS, USER))!.refreshLeaseUntil).toBeNull();
  });

  it('makes one Canva call when two instances refresh at the same time', async () => {
    const { service, otherInstance, oauth, store, cipher } = build();
    await seedExpired(store, cipher);
    const results = await Promise.all([
      service.accessToken(actor),
      otherInstance.accessToken(actor),
      service.accessToken(actor),
      otherInstance.accessToken(actor),
    ]);
    expect(results).toEqual(['access-2', 'access-2', 'access-2', 'access-2']);
    expect(oauth.refresh).toHaveBeenCalledTimes(1);
  });

  it('takes over an expired lease left by a crashed instance', async () => {
    const { service, oauth, store, cipher } = build();
    await seedExpired(store, cipher, { refreshLeaseUntil: new Date(Date.now() - 5000) });
    await expect(service.accessToken(actor)).resolves.toBe('access-2');
    expect(oauth.refresh).toHaveBeenCalledTimes(1);
  });

  it('waits for another instance that holds a live lease, then uses its result', async () => {
    const { service, oauth, store, cipher } = build();
    await seedExpired(store, cipher, { refreshLeaseUntil: new Date(Date.now() + 5000) });
    setTimeout(() => {
      void store.commitRefresh(WS, USER, 0, {
        encryptedAccessToken: cipher.encrypt('from-other'),
        encryptedRefreshToken: cipher.encrypt('r-other'),
        accessExpiresAt: new Date(Date.now() + 3600_000),
      });
    }, 30);
    await expect(service.accessToken(actor)).resolves.toBe('from-other');
    expect(oauth.refresh).not.toHaveBeenCalled();
  });

  it('gives up with a bounded wait when a lease is never released', async () => {
    const { service, oauth, store, cipher } = build();
    await seedExpired(store, cipher, { refreshLeaseUntil: new Date(Date.now() + 60_000) });
    const started = Date.now();
    await expect(service.accessToken(actor)).rejects.toMatchObject({ status: 503 });
    expect(Date.now() - started).toBeLessThan(2_000);
    expect(oauth.refresh).not.toHaveBeenCalled();
  });

  it('releases the lease after a failed refresh, so the next request can try again', async () => {
    const refresh = jest
      .fn()
      .mockRejectedValueOnce(new CanvaOAuthError('unreachable', null))
      .mockResolvedValueOnce(tokens(3));
    const { service, oauth, store, cipher } = build(fakeOAuth({ refresh }));
    await seedExpired(store, cipher);
    await expect(service.accessToken(actor)).rejects.toMatchObject({ status: 502 });
    expect((await store.find(WS, USER))!.refreshLeaseUntil).toBeNull();
    await expect(service.accessToken(actor)).resolves.toBe('access-3');
    expect(oauth.refresh).toHaveBeenCalledTimes(2);
  });

  it('marks the connection for reconnection on invalid_grant and stops calling Canva', async () => {
    const refresh = jest.fn(async () => {
      throw new CanvaOAuthError('invalid_grant', 400);
    });
    const { service, oauth, store, cipher } = build(fakeOAuth({ refresh }));
    await seedExpired(store, cipher);
    await expect(service.accessToken(actor)).rejects.toMatchObject({ status: 409 });
    await expect(service.status(actor)).resolves.toMatchObject({ status: 'needs_reconnect' });
    await expect(service.accessToken(actor)).rejects.toMatchObject({ status: 409 });
    expect(oauth.refresh).toHaveBeenCalledTimes(1);
  });

  it('refuses to commit a refresh whose version moved, and releases the lease', async () => {
    const store = new MemoryStore();
    const refresh = jest.fn(async () => {
      // Simulates a writer that changed the row while this refresh was in flight.
      store.rows.get(`${WS}:${USER}`)!.tokenVersion += 1;
      return tokens(4);
    });
    const { service, store: s, cipher } = build(fakeOAuth({ refresh }), store);
    await seedExpired(s, cipher);
    await expect(service.accessToken(actor)).rejects.toMatchObject({ status: 409 });
    expect((await s.find(WS, USER))!.refreshLeaseUntil).toBeNull();
  });

  it('does not let one workspace read another workspace\'s connection', async () => {
    const { service, oauth, store, cipher } = build();
    await seedExpired(store, cipher);
    const elsewhere: CanvaActor = { ...actor, workspaceId: OTHER_WS };
    await expect(service.accessToken(elsewhere)).rejects.toMatchObject({ status: 409, message: 'Connect Canva first' });
    expect(oauth.refresh).not.toHaveBeenCalled();
  });
});

describe('CanvaConnectionService: disconnect and membership', () => {
  it('revokes the refresh token and removes the connection', async () => {
    const { service, oauth, store, cipher } = build();
    await seedExpired(store, cipher, { encryptedRefreshToken: cipher.encrypt('refresh-live') });
    await service.disconnect(actor);
    expect(oauth.revoke).toHaveBeenCalledWith('refresh-live');
    await expect(store.find(WS, USER)).resolves.toBeNull();
  });

  it('still removes local tokens when Canva cannot be reached to revoke them', async () => {
    const revoke = jest.fn(async () => {
      throw new CanvaOAuthError('unreachable', null);
    });
    const { service, store, cipher } = build(fakeOAuth({ revoke }));
    await seedExpired(store, cipher);
    await service.disconnect(actor);
    await expect(store.find(WS, USER)).resolves.toBeNull();
  });

  it('revokes before the membership is removed, through revokeForMember', async () => {
    const { service, oauth, store, cipher } = build();
    await seedExpired(store, cipher, { encryptedRefreshToken: cipher.encrypt('refresh-member') });
    await service.revokeForMember(actor);
    expect(oauth.revoke).toHaveBeenCalledWith('refresh-member');
    await expect(store.find(WS, USER)).resolves.toBeNull();
  });
});
