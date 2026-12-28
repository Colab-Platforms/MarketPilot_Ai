import type { ConfigService } from '@nestjs/config';
import { ErrorCode } from '@marketpilot/contracts';
import type { Env } from '@/config';
import { DomainError } from '@/common';
import type { AssetsService, LibraryImageSource } from '@/modules/assets';
import type { CanvaConnectionService, CanvaActor } from './canva-connection.service';
import type {
  CanvaEditSessionRepository,
  SaveReservation,
  SessionOwner,
  StoredCanvaSession,
} from './canva-edit-session.repository';
import type { CanvaExportService } from './canva-export.service';
import { CANVA_SAVE_LEASE_MS, CANVA_SAVES_PER_USER_PER_HOUR, CanvaSaveService } from './canva-save.service';

const TOKEN = 'canva-token-that-must-never-appear';
const HOST = 'exports.canva.example';
const DOWNLOAD = `https://${HOST}/export/abc.png`;
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(64)]);
const owner: CanvaActor = { workspaceId: 'w1', userId: 'owner-1', role: 'owner' };
const sessionId = 'a0000000-0000-4000-8000-000000000001';
const SOURCE = '0193a000-0000-7000-8000-00000000000a';

const picture = (overrides: Partial<LibraryImageSource> = {}): LibraryImageSource => ({
  kind: 'image',
  url: 'https://res.cloudinary.com/demo/image/upload/v1/marketpilot_library/w1/a.jpg',
  mediaType: 'image/jpeg',
  bytes: 1_000,
  brandId: 'brand-1',
  folder: 'marketpilot_library/w1',
  ...overrides,
});

const session = (overrides: Partial<StoredCanvaSession> = {}): StoredCanvaSession => ({
  id: sessionId,
  workspaceId: 'w1',
  userId: 'owner-1',
  sourceAssetId: SOURCE,
  resultAssetId: null,
  canvaAssetId: 'canva-asset',
  canvaDesignId: 'design-1',
  status: 'active',
  linkValidUntil: new Date(Date.now() + 1_000_000),
  idempotencyKey: 'k1',
  lastOpenedAt: null,
  removedAt: null,
  createdAt: new Date(),
  saveLeaseToken: null,
  saveLeaseUntil: null,
  ...overrides,
});

const savedAsset = (id: string) => ({
  id,
  kind: 'image' as const,
  source: 'canva' as const,
  url: `https://res.cloudinary.com/demo/image/upload/v1/marketpilot_library/w1/${id}.png`,
  name: null,
  width: 800,
  height: 600,
  bytes: PNG.length,
  durationSeconds: null,
  createdAt: '2026-12-23T10:00:00.000Z',
  styleReference: false,
  editable: false,
  feedback: null,
});

// The fake follows the real repository's rules for the lease and the recording step. The limit and busy decisions are
// made by the reservation, which the repository tests cover against a real database. Tests set those outcomes here.
function fakeRepository(rows: StoredCanvaSession[]) {
  const mine = (o: SessionOwner) => (row: StoredCanvaSession) =>
    row.workspaceId === o.workspaceId && row.userId === o.userId;
  const state = { nextReservation: 'reserved' as SaveReservation['kind'] };
  const repo = {
    rows,
    state,
    findOwnSession: jest.fn(async (o: SessionOwner, id: string) => rows.find((r) => r.id === id && mine(o)(r)) ?? null),
    reserveOwnSave: jest.fn(async (o: SessionOwner, id: string, _now: Date, lease: { token: string; until: Date }) => {
      const row = rows.find((r) => r.id === id && mine(o)(r) && r.status === 'active');
      if (!row) return { kind: 'not_found' as const };
      if (state.nextReservation === 'already_saved') return { kind: 'already_saved' as const, assetId: row.resultAssetId ?? '' };
      if (state.nextReservation !== 'reserved') {
        return { kind: state.nextReservation as Exclude<SaveReservation['kind'], 'already_saved' | 'reserved'> };
      }
      row.saveLeaseToken = lease.token;
      row.saveLeaseUntil = lease.until;
      return { kind: 'reserved' as const };
    }),
    recordOwnSaveResult: jest.fn(async (o: SessionOwner, id: string, token: string, assetId: string) => {
      const row = rows.find((r) => r.id === id && mine(o)(r) && r.status === 'active' && r.saveLeaseToken === token);
      if (!row) return false;
      row.resultAssetId = assetId;
      row.saveLeaseToken = null;
      row.saveLeaseUntil = null;
      return true;
    }),
    releaseOwnSaveLease: jest.fn(async (o: SessionOwner, id: string, token: string) => {
      const row = rows.find((r) => r.id === id && mine(o)(r) && r.saveLeaseToken === token);
      if (row) {
        row.saveLeaseToken = null;
        row.saveLeaseUntil = null;
      }
    }),
  };
  return repo;
}

function setup(rows: StoredCanvaSession[] = [session()], hosts = HOST) {
  const repository = fakeRepository(rows);
  const store = new Map<string, ReturnType<typeof savedAsset>>();
  const assets = {
    libraryImageForEdit: jest.fn().mockResolvedValue(picture()),
    saveCanvaExport: jest.fn(async () => {
      const asset = savedAsset(`asset-${store.size + 1}`);
      store.set(asset.id, asset);
      return asset;
    }),
    removeAssetInWorkspace: jest.fn(async (_w: string, id: string) => {
      store.delete(id);
    }),
    libraryAssetOf: jest.fn(async (_w: string, id: string) => store.get(id) ?? null),
  };
  const connections = { accessToken: jest.fn().mockResolvedValue(TOKEN) };
  const exports = { exportPng: jest.fn().mockResolvedValue(DOWNLOAD) };
  const config = { get: jest.fn(() => hosts) };
  const service = new CanvaSaveService(
    repository as unknown as CanvaEditSessionRepository,
    assets as unknown as AssetsService,
    connections as unknown as CanvaConnectionService,
    exports as unknown as CanvaExportService,
    config as unknown as ConfigService<Env, true>,
  );
  return { service, repository, assets, connections, exports, store };
}

async function failureOf(work: Promise<unknown>): Promise<DomainError> {
  try {
    await work;
  } catch (error) {
    if (error instanceof DomainError) return error;
    throw error;
  }
  throw new Error('expected the save to fail');
}

describe('CanvaSaveService.save: success', () => {
  beforeEach(() => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response(PNG));
  });
  afterEach(() => jest.restoreAllMocks());

  it('exports the design, stores the PNG as a new Canva library asset, and records it on the session', async () => {
    const { service, exports, connections, assets, repository } = setup();
    const result = await service.save(owner, sessionId);
    expect(connections.accessToken).toHaveBeenCalledWith(owner);
    expect(exports.exportPng).toHaveBeenCalledWith(TOKEN, 'design-1');
    expect(assets.saveCanvaExport).toHaveBeenCalledWith(owner, { brandId: 'brand-1', createdByUserId: 'owner-1', bytes: PNG });
    expect(result.asset).toMatchObject({ source: 'canva', kind: 'image' });
    expect(repository.rows[0]?.resultAssetId).toBe(result.asset.id);
    expect(repository.rows[0]?.saveLeaseToken).toBeNull();
  });

  it('takes a lease of the full save length, and clears it once the copy is recorded', async () => {
    const { service, repository } = setup();
    await service.save(owner, sessionId);
    const lease = repository.reserveOwnSave.mock.calls[0]?.[3] as { token: string; until: Date };
    expect(lease.token).toMatch(/^[0-9a-f-]{36}$/);
    expect(lease.until.getTime() - Date.now()).toBeGreaterThan(CANVA_SAVE_LEASE_MS - 10_000);
    expect(repository.rows[0]?.saveLeaseUntil).toBeNull();
  });

  it('never changes the original picture: it is only read, and no removal touches it', async () => {
    const { service, assets, repository } = setup();
    const result = await service.save(owner, sessionId);
    expect(assets.libraryImageForEdit).toHaveBeenCalledWith(owner, SOURCE);
    expect(assets.removeAssetInWorkspace).not.toHaveBeenCalled();
    expect(repository.rows[0]?.sourceAssetId).toBe(SOURCE);
    expect(result.asset.id).not.toBe(SOURCE);
  });

  it('returns the live copy on a repeat save, with no export, upload or lease', async () => {
    const rows = [session({ resultAssetId: 'asset-live' })];
    const { service, exports, assets, repository, store } = setup(rows);
    store.set('asset-live', savedAsset('asset-live'));
    repository.state.nextReservation = 'already_saved';
    const result = await service.save(owner, sessionId);
    expect(result.asset.id).toBe('asset-live');
    expect(exports.exportPng).not.toHaveBeenCalled();
    expect(assets.saveCanvaExport).not.toHaveBeenCalled();
    expect(repository.releaseOwnSaveLease).not.toHaveBeenCalled();
  });

  it('shares one save between parallel requests for the same session in this process', async () => {
    const { service, exports, assets } = setup();
    const [a, b] = await Promise.all([service.save(owner, sessionId), service.save(owner, sessionId)]);
    expect(a.asset.id).toBe(b.asset.id);
    expect(exports.exportPng).toHaveBeenCalledTimes(1);
    expect(assets.saveCanvaExport).toHaveBeenCalledTimes(1);
  });

  it('saves again after the previous Library copy was deleted, and records the new copy', async () => {
    const rows = [session({ resultAssetId: 'asset-deleted' })];
    const { service, repository, exports } = setup(rows);
    const result = await service.save(owner, sessionId);
    expect(exports.exportPng).toHaveBeenCalledTimes(1);
    expect(result.asset.id).not.toBe('asset-deleted');
    expect(repository.rows[0]?.resultAssetId).toBe(result.asset.id);
  });
});

describe('CanvaSaveService.save: another save is running', () => {
  afterEach(() => jest.restoreAllMocks());

  it('refuses with 409 while another instance holds the lease, with no export', async () => {
    const { service, repository, exports } = setup();
    repository.state.nextReservation = 'busy';
    expect(await failureOf(service.save(owner, sessionId))).toMatchObject({ status: 409 });
    expect(exports.exportPng).not.toHaveBeenCalled();
  });

  it('keeps only the copy recorded first when this save lost its lease, and returns a conflict', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response(PNG));
    const rows = [session()];
    const { service, assets, repository } = setup(rows);
    assets.saveCanvaExport.mockImplementationOnce(async () => {
      // The lease expired and another save took it over while this one was uploading.
      rows[0]!.saveLeaseToken = 'other-token';
      return savedAsset('asset-ours');
    });
    expect(await failureOf(service.save(owner, sessionId))).toMatchObject({ status: 409 });
    expect(assets.removeAssetInWorkspace).toHaveBeenCalledWith('w1', 'asset-ours');
    expect(repository.rows[0]?.resultAssetId).toBeNull();
  });
});

describe('CanvaSaveService.save: ownership and session state', () => {
  it.each([
    ['another member of the workspace', { workspaceId: 'w1', userId: 'member-2', role: 'creator' as const }],
    ['a workspace admin', { workspaceId: 'w1', userId: 'admin-3', role: 'admin' as const }],
    ['a member of another workspace', { workspaceId: 'w2', userId: 'owner-1', role: 'owner' as const }],
  ])('returns 404 to %s, and reserves nothing', async (_label, actor) => {
    const { service, repository, exports, connections } = setup();
    expect(await failureOf(service.save(actor, sessionId))).toMatchObject({ status: 404 });
    expect(repository.reserveOwnSave).not.toHaveBeenCalled();
    expect(connections.accessToken).not.toHaveBeenCalled();
    expect(exports.exportPng).not.toHaveBeenCalled();
  });

  it('returns 404 for a removed session and 410 for an unavailable one, without reserving', async () => {
    const removed = setup([session({ status: 'removed', removedAt: new Date() })]);
    expect(await failureOf(removed.service.save(owner, sessionId))).toMatchObject({ status: 404 });
    expect(removed.repository.reserveOwnSave).not.toHaveBeenCalled();
    const unavailable = setup([session({ status: 'unavailable' })]);
    expect(await failureOf(unavailable.service.save(owner, sessionId))).toMatchObject({ status: 410 });
    expect(unavailable.repository.reserveOwnSave).not.toHaveBeenCalled();
  });

  it('refuses with 422 when the original picture was deleted, and frees the lease', async () => {
    const withoutSource = setup([session({ sourceAssetId: null })]);
    expect(await failureOf(withoutSource.service.save(owner, sessionId))).toMatchObject({ status: 422 });
    expect(withoutSource.repository.releaseOwnSaveLease).toHaveBeenCalled();
    expect(withoutSource.exports.exportPng).not.toHaveBeenCalled();
    const deleted = setup();
    deleted.assets.libraryImageForEdit.mockResolvedValue(null);
    expect(await failureOf(deleted.service.save(owner, sessionId))).toMatchObject({ status: 422 });
    expect(deleted.exports.exportPng).not.toHaveBeenCalled();
  });

  it('refuses a source that is not an image', async () => {
    const { service, assets, exports } = setup();
    assets.libraryImageForEdit.mockResolvedValue(picture({ kind: 'video' }));
    expect(await failureOf(service.save(owner, sessionId))).toMatchObject({ status: 422 });
    expect(exports.exportPng).not.toHaveBeenCalled();
  });
});

describe('CanvaSaveService.save: limits are decided by the reservation', () => {
  afterEach(() => jest.restoreAllMocks());

  it('refuses with 429 at the hourly limit, before any export or lease', async () => {
    const { service, repository, exports } = setup();
    repository.state.nextReservation = 'user_limit';
    expect(await failureOf(service.save(owner, sessionId))).toMatchObject({ status: 429 });
    expect(exports.exportPng).not.toHaveBeenCalled();
    expect(repository.releaseOwnSaveLease).not.toHaveBeenCalled();
  });

  it('refuses with 429 at the daily workspace limit, before any export', async () => {
    const { service, repository, exports } = setup();
    repository.state.nextReservation = 'workspace_limit';
    expect(await failureOf(service.save(owner, sessionId))).toMatchObject({ status: 429 });
    expect(exports.exportPng).not.toHaveBeenCalled();
  });

  it('keeps the approved limit numbers', () => {
    expect(CANVA_SAVES_PER_USER_PER_HOUR).toBe(20);
  });
});

describe('CanvaSaveService.save: failures leave nothing behind and free the lease', () => {
  afterEach(() => jest.restoreAllMocks());

  it('reports a Canva Pro requirement as 409, saves nothing, and frees the lease', async () => {
    const { service, exports, assets, repository } = setup();
    exports.exportPng.mockRejectedValue(new DomainError(ErrorCode.Conflict, 'Exporting this design needs a Canva Pro plan', 409));
    expect(await failureOf(service.save(owner, sessionId))).toMatchObject({ status: 409 });
    expect(assets.saveCanvaExport).not.toHaveBeenCalled();
    expect(repository.rows[0]?.resultAssetId).toBeNull();
    expect(repository.rows[0]?.saveLeaseToken).toBeNull();
  });

  it('refuses to download anything while no host is verified (fails closed), with no network call', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const { service, assets, repository } = setup([session()], '');
    expect(await failureOf(service.save(owner, sessionId))).toMatchObject({ status: 503 });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(assets.saveCanvaExport).not.toHaveBeenCalled();
    expect(repository.rows[0]?.saveLeaseToken).toBeNull();
  });

  it('refuses a download address on a host that is not verified, with no network call', async () => {
    const fetchSpy = jest.spyOn(global, 'fetch');
    const { service, exports, assets } = setup([session()], 'other.canva.example');
    exports.exportPng.mockResolvedValue('https://evil.example/a.png');
    expect(await failureOf(service.save(owner, sessionId))).toMatchObject({ status: 502 });
    expect(fetchSpy).not.toHaveBeenCalled();
    expect(assets.saveCanvaExport).not.toHaveBeenCalled();
  });

  it('refuses an exported file that is not a PNG, and an oversized one', async () => {
    const notPng = setup();
    jest.spyOn(global, 'fetch').mockResolvedValueOnce(new Response(Buffer.from('<svg></svg>')));
    expect(await failureOf(notPng.service.save(owner, sessionId))).toMatchObject({ status: 502 });
    expect(notPng.assets.saveCanvaExport).not.toHaveBeenCalled();

    const oversized = setup();
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValueOnce(new Response(PNG, { headers: { 'content-length': String(11 * 1024 * 1024) } }));
    expect(await failureOf(oversized.service.save(owner, sessionId))).toMatchObject({ status: 422 });
    expect(oversized.assets.saveCanvaExport).not.toHaveBeenCalled();
  });

  it('reports a failed download as 502 and saves nothing', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValueOnce(new Response('x', { status: 404 }));
    const { service, assets } = setup();
    expect(await failureOf(service.save(owner, sessionId))).toMatchObject({ status: 502 });
    expect(assets.saveCanvaExport).not.toHaveBeenCalled();
  });

  it('reports a media storage failure as 502 without its details, and records nothing', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response(PNG));
    const { service, assets, repository } = setup();
    assets.saveCanvaExport.mockRejectedValueOnce(new Error('Media storage rejected the upload with status 500'));
    const error = await failureOf(service.save(owner, sessionId));
    expect(error).toMatchObject({ status: 502 });
    expect(error.message).not.toContain('500');
    expect(repository.rows[0]?.resultAssetId).toBeNull();
    expect(repository.rows[0]?.saveLeaseToken).toBeNull();
  });

  it('passes through a refusal from the library itself, such as a missing role', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response(PNG));
    const { service, assets } = setup();
    assets.saveCanvaExport.mockRejectedValueOnce(
      new DomainError(ErrorCode.Forbidden, 'Your role can view the library but not change it', 403),
    );
    expect(await failureOf(service.save(owner, sessionId))).toMatchObject({ status: 403 });
  });

  it('reports a missing or expired Canva connection, with no export, and frees the lease', async () => {
    const { service, connections, exports, repository } = setup();
    connections.accessToken.mockRejectedValue(new DomainError(ErrorCode.Conflict, 'Reconnect Canva to continue', 409));
    expect(await failureOf(service.save(owner, sessionId))).toMatchObject({ status: 409 });
    expect(exports.exportPng).not.toHaveBeenCalled();
    expect(repository.rows[0]?.saveLeaseToken).toBeNull();
  });

  it("still reports the save's own error when freeing the lease fails", async () => {
    const { service, exports, repository } = setup();
    exports.exportPng.mockRejectedValue(new DomainError(ErrorCode.Internal, 'Canva did not respond. Try again in a moment.', 502));
    repository.releaseOwnSaveLease.mockRejectedValueOnce(new Error('database unavailable'));
    expect(await failureOf(service.save(owner, sessionId))).toMatchObject({ status: 502 });
  });

  it('keeps the token out of the messages the save produces', async () => {
    const { service, connections } = setup();
    connections.accessToken.mockRejectedValue(new DomainError(ErrorCode.Conflict, 'Reconnect Canva to continue', 409));
    const error = await failureOf(service.save(owner, sessionId));
    expect(error.message).not.toContain(TOKEN);
  });
});
