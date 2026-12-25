import { type AddressInfo } from 'node:net';
import { type CanActivate, type ExecutionContext, type INestApplication } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Test } from '@nestjs/testing';
import type { Request } from 'express';
import { ErrorCode } from '@marketpilot/contracts';
import { AllExceptionsFilter, DomainError } from '@/common';
import type { AuthPrincipal } from '@/modules/identity';
import { CanvaApiClient, CanvaApiError } from './canva-api.client';
import { CanvaConnectionService } from './canva-connection.service';
import { CanvaController } from './canva.controller';
import { CanvaEditSessionRepository, type SessionOwner, type StoredCanvaSession } from './canva-edit-session.repository';
import { CanvaEditSessionService } from './canva-edit-session.service';
import { CanvaFlowSigner } from './canva-flow';
import { CanvaImportService } from './canva-import.service';
import { CanvaSaveService } from './canva-save.service';
import { CanvaReturnService } from './canva-return.service';

const SESSION = 'a0000000-0000-4000-8000-000000000001';
const OTHER_SESSION = 'a0000000-0000-4000-8000-000000000002';
const PICTURE = '0193a000-0000-7000-8000-000000000001';
const TOKEN = 'canva-token-that-must-never-appear';

// Stand-in for the global AuthGuard. The real guard, with its token rules, is tested in the identity module. This
// one maps a bearer value to a principal, and rejects a request with no principal the way the decorator does.
const principals: Record<string, AuthPrincipal> = {
  'Bearer owner': { userId: 'owner-1', workspaceId: 'w1', role: 'owner', sessionId: 's1', emailVerified: true },
  'Bearer member': { userId: 'member-2', workspaceId: 'w1', role: 'creator', sessionId: 's2', emailVerified: true },
  'Bearer admin': { userId: 'admin-3', workspaceId: 'w1', role: 'admin', sessionId: 's3', emailVerified: true },
  'Bearer other-workspace': { userId: 'owner-1', workspaceId: 'w2', role: 'owner', sessionId: 's4', emailVerified: true },
};
const testGuard: CanActivate = {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();
    const principal = principals[request.headers.authorization ?? ''];
    if (principal) request.auth = principal;
    return true;
  },
};

function session(overrides: Partial<StoredCanvaSession> = {}): StoredCanvaSession {
  return {
    id: SESSION,
    workspaceId: 'w1',
    userId: 'owner-1',
    sourceAssetId: PICTURE,
    resultAssetId: null,
    saveLeaseToken: null,
    saveLeaseUntil: null,
    canvaAssetId: 'canva-asset',
    canvaDesignId: 'design-secret-id',
    status: 'active',
    linkValidUntil: new Date(Date.now() + 1_000_000),
    idempotencyKey: 'k1',
    lastOpenedAt: null,
    removedAt: null,
    createdAt: new Date('2026-12-20T00:00:00.000Z'),
    ...overrides,
  };
}

// Same owner rule as the Prisma repository: a lookup needs the workspace AND the owner.
function fakeRepository(rows: StoredCanvaSession[]) {
  const mine = (owner: SessionOwner) => (row: StoredCanvaSession) =>
    row.workspaceId === owner.workspaceId && row.userId === owner.userId;
  return {
    findOwnSession: async (owner: SessionOwner, id: string) => rows.find((r) => r.id === id && mine(owner)(r)) ?? null,
    findOwnSessionByKey: async () => null,
    listOwnSessions: async (owner: SessionOwner) => rows.filter(mine(owner)),
    touchOwnSession: async (owner: SessionOwner, id: string, now: Date, validUntil: Date) => {
      const row = rows.find((r) => r.id === id && mine(owner)(r) && r.status === 'active');
      if (row) Object.assign(row, { lastOpenedAt: now, linkValidUntil: validUntil });
    },
    markOwnSessionUnavailable: async (owner: SessionOwner, id: string) => {
      const row = rows.find((r) => r.id === id && mine(owner)(r) && r.status === 'active');
      if (row) row.status = 'unavailable';
    },
    markOwnSessionRemoved: async (owner: SessionOwner, id: string, now: Date) => {
      const row = rows.find((r) => r.id === id && mine(owner)(r));
      if (!row || row.status === 'removed') return false;
      Object.assign(row, { status: 'removed', removedAt: now });
      return true;
    },
  };
}

interface Harness {
  saves: { save: jest.Mock };
  app: INestApplication;
  url: string;
  rows: StoredCanvaSession[];
  canva: { getDesignEditUrl: jest.Mock };
  connections: { accessToken: jest.Mock };
  imports: { createEditDesign: jest.Mock };
  returns: { handle: jest.Mock };
}

async function start(rows: StoredCanvaSession[]): Promise<Harness> {
  const canva = { getDesignEditUrl: jest.fn().mockResolvedValue('https://www.canva.com/design/d1/edit?fresh=1') };
  const connections = { accessToken: jest.fn().mockResolvedValue(TOKEN) };
  const saves = { save: jest.fn().mockResolvedValue({ asset: { id: 'asset-saved', source: 'canva' } }) };
  const returns = { handle: jest.fn().mockResolvedValue({ result: 'edited', sessionId: SESSION }) };
  const imports = {
    createEditDesign: jest.fn().mockResolvedValue({ sessionId: OTHER_SESSION, editUrl: 'https://www.canva.com/design/new/edit' }),
  };
  const moduleRef = await Test.createTestingModule({
    controllers: [CanvaController],
    providers: [
      { provide: CanvaConnectionService, useValue: connections },
      { provide: CanvaFlowSigner, useValue: {} },
      { provide: CanvaImportService, useValue: imports },
      { provide: CanvaSaveService, useValue: saves },
      { provide: CanvaReturnService, useValue: returns },
      { provide: CanvaEditSessionRepository, useValue: fakeRepository(rows) },
      { provide: CanvaApiClient, useValue: canva },
      { provide: ConfigService, useValue: { get: (key: string) => (key === 'NODE_ENV' ? 'test' : 'http://localhost:3000') } },
      CanvaEditSessionService,
    ],
  }).compile();
  const app = moduleRef.createNestApplication({ logger: false });
  app.setGlobalPrefix('v1');
  app.useGlobalGuards(testGuard);
  app.useGlobalFilters(new AllExceptionsFilter());
  await app.listen(0, '127.0.0.1');
  const { port } = app.getHttpServer().address() as AddressInfo;
  return { app, url: `http://127.0.0.1:${port}/v1/integrations/canva`, rows, canva, connections, imports, saves, returns };
}

async function call(
  harness: Harness,
  method: string,
  path: string,
  options: { auth?: string; body?: unknown; headers?: Record<string, string>; redirect?: 'manual' } = {},
) {
  const headers: Record<string, string> = { ...options.headers };
  if (options.auth) headers.authorization = options.auth;
  if (options.body !== undefined) headers['content-type'] = 'application/json';
  const response = await fetch(`${harness.url}${path}`, {
    method,
    headers,
    redirect: options.redirect ?? 'follow',
    body: options.body === undefined ? undefined : JSON.stringify(options.body),
  });
  const text = await response.text();
  return { status: response.status, headers: response.headers, body: parseBody(text), text };
}

// Redirects answer with plain text, so a body that is not JSON is kept as text and not parsed.
function parseBody(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return null;
  }
}

const errorCodeOf = (body: unknown) => (body as { error?: { code?: string } })?.error?.code;

describe('Canva routes over HTTP', () => {
  let harness: Harness;
  afterEach(async () => {
    await harness?.app.close();
  });

  describe('authentication', () => {
    it('rejects a request with no principal with 401 on every session route', async () => {
      harness = await start([session()]);
      for (const [method, path] of [
        ['GET', '/sessions'],
        ['POST', `/sessions/${SESSION}/open`],
        ['DELETE', `/sessions/${SESSION}`],
        ['POST', '/designs'],
      ] as const) {
        const body = path === '/designs' ? { assetId: PICTURE } : undefined;
        const response = await call(harness, method, path, { headers: { 'idempotency-key': 'k' }, body });
        expect(response.status).toBe(401);
        expect(errorCodeOf(response.body)).toBe(ErrorCode.Unauthenticated);
      }
    });
  });

  describe('create (POST /designs)', () => {
    beforeEach(async () => {
      harness = await start([]);
    });

    it('requires an Idempotency-Key header', async () => {
      const response = await call(harness, 'POST', '/designs', { auth: 'Bearer owner', body: { assetId: PICTURE } });
      expect(response.status).toBe(400);
      expect(errorCodeOf(response.body)).toBe(ErrorCode.Validation);
      expect(harness.imports.createEditDesign).not.toHaveBeenCalled();
    });

    it.each([
      ['an empty key', ''],
      ['a blank key', '   '],
      ['a key over 100 characters', 'x'.repeat(101)],
    ])('rejects %s', async (_label, key) => {
      const response = await call(harness, 'POST', '/designs', {
        auth: 'Bearer owner',
        body: { assetId: PICTURE },
        headers: { 'idempotency-key': key },
      });
      expect(response.status).toBe(400);
      expect(harness.imports.createEditDesign).not.toHaveBeenCalled();
    });

    it('rejects a body that names an owner, so ownership cannot be chosen by the client', async () => {
      const response = await call(harness, 'POST', '/designs', {
        auth: 'Bearer owner',
        body: { assetId: PICTURE, userId: 'someone-else' },
        headers: { 'idempotency-key': 'k1' },
      });
      expect(response.status).toBe(400);
      expect(harness.imports.createEditDesign).not.toHaveBeenCalled();
    });

    it('passes the caller, not anyone in the body, and returns the session with no-store', async () => {
      const response = await call(harness, 'POST', '/designs', {
        auth: 'Bearer member',
        body: { assetId: PICTURE },
        headers: { 'idempotency-key': 'k1' },
      });
      expect(response.status).toBe(201);
      expect(response.body).toEqual({ sessionId: OTHER_SESSION, editUrl: 'https://www.canva.com/design/new/edit' });
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(harness.imports.createEditDesign).toHaveBeenCalledWith(
        expect.objectContaining({ userId: 'member-2', workspaceId: 'w1' }),
        PICTURE,
        'k1',
      );
    });
  });

  describe('list (GET /sessions)', () => {
    it('returns only the caller’s sessions and never the Canva design ID', async () => {
      harness = await start([session(), session({ id: OTHER_SESSION, userId: 'member-2', canvaDesignId: 'other-design' })]);
      const response = await call(harness, 'GET', '/sessions', { auth: 'Bearer member' });
      expect(response.status).toBe(200);
      const items = (response.body as { items: { id: string }[] }).items;
      expect(items.map((item) => item.id)).toEqual([OTHER_SESSION]);
      expect(response.text).not.toContain('design-secret-id');
      expect(response.text).not.toContain('other-design');
    });

    it('does not list another workspace’s sessions', async () => {
      harness = await start([session()]);
      const response = await call(harness, 'GET', '/sessions', { auth: 'Bearer other-workspace' });
      expect((response.body as { items: unknown[] }).items).toEqual([]);
    });
  });

  describe('open (POST /sessions/:id/open)', () => {
    it('returns a fresh edit link to the owner with no-store', async () => {
      harness = await start([session()]);
      const response = await call(harness, 'POST', `/sessions/${SESSION}/open`, { auth: 'Bearer owner' });
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ editUrl: expect.stringMatching(/^https:\/\/www\.canva\.com\/design\/d1\/edit\?fresh=1&target_state=[A-Za-z0-9_-]+$/) });
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(harness.canva.getDesignEditUrl).toHaveBeenCalledWith(TOKEN, 'design-secret-id');
      expect(response.text).not.toContain(TOKEN);
    });

    it('returns 404 to another member, to an admin, and to another workspace, without calling Canva', async () => {
      harness = await start([session()]);
      for (const auth of ['Bearer member', 'Bearer admin', 'Bearer other-workspace']) {
        const response = await call(harness, 'POST', `/sessions/${SESSION}/open`, { auth });
        expect(response.status).toBe(404);
        expect(errorCodeOf(response.body)).toBe(ErrorCode.NotFound);
      }
      expect(harness.canva.getDesignEditUrl).not.toHaveBeenCalled();
    });

    it('rejects a session ID that is not a UUID with 400', async () => {
      harness = await start([session()]);
      const response = await call(harness, 'POST', '/sessions/not-a-uuid/open', { auth: 'Bearer owner' });
      expect(response.status).toBe(400);
    });

    it('returns 410 for an unavailable session without calling Canva', async () => {
      harness = await start([session({ status: 'unavailable' })]);
      const response = await call(harness, 'POST', `/sessions/${SESSION}/open`, { auth: 'Bearer owner' });
      expect(response.status).toBe(410);
      expect(harness.canva.getDesignEditUrl).not.toHaveBeenCalled();
    });

    it('marks the session unavailable and returns 410 only on a confirmed design_not_found', async () => {
      harness = await start([session()]);
      harness.canva.getDesignEditUrl.mockRejectedValue(new CanvaApiError('rejected', 404, 'design_not_found'));
      const response = await call(harness, 'POST', `/sessions/${SESSION}/open`, { auth: 'Bearer owner' });
      expect(response.status).toBe(410);
      expect(harness.rows[0]?.status).toBe('unavailable');
    });

    it.each([
      ['a rate limit', new CanvaApiError('rate_limited', 429), 429, 'rate_limited'],
      ['a network failure', new CanvaApiError('unreachable', null), 502, 'internal_error'],
      ['a server error', new CanvaApiError('rejected', 500), 502, 'internal_error'],
      ['a rejected token', new CanvaApiError('rejected', 401), 409, 'conflict'],
      ['a permission refusal', new CanvaApiError('rejected', 403, 'permission_denied'), 409, 'forbidden'],
    ])('maps %s to its status and leaves the session active', async (_label, cause, status, code) => {
      harness = await start([session()]);
      harness.canva.getDesignEditUrl.mockRejectedValue(cause);
      const response = await call(harness, 'POST', `/sessions/${SESSION}/open`, { auth: 'Bearer owner' });
      expect(response.status).toBe(status);
      expect(errorCodeOf(response.body)).toBe(code);
      expect(harness.rows[0]?.status).toBe('active');
      expect(response.text).not.toContain(TOKEN);
    });

    it('asks to reconnect when the owner has no valid Canva connection', async () => {
      harness = await start([session()]);
      harness.connections.accessToken.mockRejectedValue(new DomainError(ErrorCode.Conflict, 'Reconnect Canva to continue', 409));
      const response = await call(harness, 'POST', `/sessions/${SESSION}/open`, { auth: 'Bearer owner' });
      expect(response.status).toBe(409);
      expect(harness.canva.getDesignEditUrl).not.toHaveBeenCalled();
    });
  });

  describe('remove (DELETE /sessions/:id)', () => {
    it('removes the owner’s session with 204 and leaves the Canva design alone', async () => {
      harness = await start([session()]);
      const response = await call(harness, 'DELETE', `/sessions/${SESSION}`, { auth: 'Bearer owner' });
      expect(response.status).toBe(204);
      expect(harness.rows[0]?.status).toBe('removed');
      expect(harness.canva.getDesignEditUrl).not.toHaveBeenCalled();
    });

    it('returns 404 to another member and leaves the session unchanged', async () => {
      harness = await start([session()]);
      const response = await call(harness, 'DELETE', `/sessions/${SESSION}`, { auth: 'Bearer member' });
      expect(response.status).toBe(404);
      expect(harness.rows[0]?.status).toBe('active');
    });

    it('is safe to repeat', async () => {
      harness = await start([session()]);
      expect((await call(harness, 'DELETE', `/sessions/${SESSION}`, { auth: 'Bearer owner' })).status).toBe(204);
      expect((await call(harness, 'DELETE', `/sessions/${SESSION}`, { auth: 'Bearer owner' })).status).toBe(204);
    });
  });

  describe('return from Canva (GET /return)', () => {
    it('is public, sends the token to the return service, and redirects to the library with the session', async () => {
      harness = await start([session()]);
      const response = await call(harness, 'GET', '/return?correlation_jwt=signed-token', { redirect: 'manual' });
      expect(response.status).toBe(302);
      expect(response.headers.get('location')).toBe(`http://localhost:3000/library?canva=edited&session=${SESSION}`);
      expect(response.headers.get('cache-control')).toBe('no-store');
      expect(harness.returns.handle).toHaveBeenCalledWith('signed-token');
    });

    it.each([
      ['an expired token', { result: 'edit-expired' }, 'edit-expired'],
      ['a refused or failed return', { result: 'edit-failed' }, 'edit-failed'],
    ])('redirects %s with its result word and no session', async (_label, outcome, word) => {
      harness = await start([session()]);
      harness.returns.handle.mockResolvedValueOnce(outcome);
      const response = await call(harness, 'GET', '/return?correlation_jwt=t', { redirect: 'manual' });
      expect(response.headers.get('location')).toBe(`http://localhost:3000/library?canva=${word}`);
    });

    it('still redirects when the token is missing', async () => {
      harness = await start([session()]);
      harness.returns.handle.mockResolvedValueOnce({ result: 'edit-failed' });
      const response = await call(harness, 'GET', '/return', { redirect: 'manual' });
      expect(response.status).toBe(302);
      expect(harness.returns.handle).toHaveBeenCalledWith(undefined);
    });
  });

  describe('save to library (POST /sessions/:id/save-to-library)', () => {
    it('passes the caller and the session to the save service, and returns the saved asset', async () => {
      harness = await start([session()]);
      const response = await call(harness, 'POST', `/sessions/${SESSION}/save-to-library`, { auth: 'Bearer owner' });
      expect(response.status).toBe(200);
      expect(response.body).toEqual({ asset: { id: 'asset-saved', source: 'canva' } });
      expect(harness.saves.save).toHaveBeenCalledWith(expect.objectContaining({ userId: 'owner-1', workspaceId: 'w1' }), SESSION);
    });

    it('requires sign-in and a valid session ID', async () => {
      harness = await start([session()]);
      expect((await call(harness, 'POST', `/sessions/${SESSION}/save-to-library`)).status).toBe(401);
      expect((await call(harness, 'POST', '/sessions/not-a-uuid/save-to-library', { auth: 'Bearer owner' })).status).toBe(400);
      expect(harness.saves.save).not.toHaveBeenCalled();
    });

    it.each([
      ['a session the caller does not own', 404, ErrorCode.NotFound],
      ['an unavailable design', 410, ErrorCode.NotFound],
      ['a saving limit', 429, ErrorCode.RateLimited],
      ['a missing download host', 503, ErrorCode.Internal],
    ])('maps %s to HTTP %i', async (_label, status, code) => {
      harness = await start([session()]);
      harness.saves.save.mockRejectedValueOnce(new DomainError(code, 'refused', status));
      const response = await call(harness, 'POST', `/sessions/${SESSION}/save-to-library`, { auth: 'Bearer member' });
      expect(response.status).toBe(status);
      expect(errorCodeOf(response.body)).toBe(code);
    });
  });
});
