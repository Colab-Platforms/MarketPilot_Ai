import { Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { MediaDownloadError, type DownloadedImage } from '@/infra/storage';
import { CanvaApiError, type CanvaApiClient } from './canva-api.client';
import type { CanvaConnectionService } from './canva-connection.service';
import type { CanvaEditSessionRepository, StoredCanvaSession } from './canva-edit-session.repository';
import type { CanvaEditSessionService } from './canva-edit-session.service';
import { CanvaImportService, type CanvaImportTiming } from './canva-import.service';
import type { AssetsService, LibraryImageSource } from '@/modules/assets';
import type { MediaStoragePort } from '@/infra/storage';

const TOKEN = 'canva-token-that-must-never-appear-in-errors';
const MAX = 10 * 1024 * 1024;
const actor = { workspaceId: 'w1', userId: 'u1', role: 'creator' as const };
const assetId = '0193a000-0000-7000-8000-000000000001';
const key = 'client-key-1';
const jpeg: DownloadedImage = { bytes: Buffer.from([0xff, 0xd8, 0xff, 0xe0]), mediaType: 'image/jpeg' };
const fast: CanvaImportTiming = { pollMs: 0, maxPollMs: 0, maxWaitMs: 1_000 };

const picture = (overrides: Partial<LibraryImageSource> = {}): LibraryImageSource => ({
  kind: 'image',
  url: 'https://res.cloudinary.com/demo/image/upload/v1/marketpilot_library/w1/a.jpg',
  mediaType: 'image/jpeg',
  bytes: 1_000,
  brandId: 'brand-1',
  folder: 'marketpilot_library/w1',
  ...overrides,
});

const existingSession = (overrides: Partial<StoredCanvaSession> = {}): StoredCanvaSession => ({
  id: 'a0000000-0000-4000-8000-000000000001',
  workspaceId: 'w1',
  userId: 'u1',
  sourceAssetId: assetId,
  resultAssetId: null,
  saveLeaseToken: null,
  saveLeaseUntil: null,
  canvaAssetId: 'canva-asset',
  canvaDesignId: 'design-1',
  status: 'active',
  linkValidUntil: new Date(Date.now() + 1_000_000),
  idempotencyKey: key,
  lastOpenedAt: null,
  removedAt: null,
  createdAt: new Date(),
  ...overrides,
});

function setup(timing: CanvaImportTiming = fast) {
  const assets = { libraryImageForEdit: jest.fn().mockResolvedValue(picture()) };
  const storage = { downloadImage: jest.fn().mockResolvedValue(jpeg) };
  const connections = { accessToken: jest.fn().mockResolvedValue(TOKEN) };
  const canva = {
    startAssetUpload: jest.fn().mockResolvedValue('job-1'),
    uploadJob: jest.fn().mockResolvedValue({ status: 'success', assetId: 'canva-asset' }),
    createDesign: jest.fn().mockResolvedValue({ designId: 'design-1', editUrl: 'https://www.canva.com/design/d1/edit' }),
  };
  const repository = {
    findOwnSessionByKey: jest.fn().mockResolvedValue(null),
    createOwnSession: jest.fn().mockResolvedValue({ id: 'a0000000-0000-4000-8000-000000000001' }),
  };
  const sessions = { editUrlFor: jest.fn().mockResolvedValue('https://www.canva.com/design/d1/edit?fresh=1') };
  const service = new CanvaImportService(
    assets as unknown as AssetsService,
    storage as unknown as MediaStoragePort,
    connections as unknown as CanvaConnectionService,
    canva as unknown as CanvaApiClient,
    repository as unknown as CanvaEditSessionRepository,
    sessions as unknown as CanvaEditSessionService,
    timing,
  );
  return { service, assets, storage, connections, canva, repository, sessions };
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

describe('CanvaImportService.createEditDesign', () => {
  afterEach(() => jest.restoreAllMocks());

  it('copies the picture into Canva, keeps a session with the design ID, and returns the session ID and edit address', async () => {
    const { service, storage, canva, repository } = setup();
    await expect(service.createEditDesign(actor, assetId, key)).resolves.toEqual({
      sessionId: 'a0000000-0000-4000-8000-000000000001',
      editUrl: expect.stringMatching(/^https:\/\/www\.canva\.com\/design\/d1\/edit\?target_state=[A-Za-z0-9_-]+$/),
    });
    expect(storage.downloadImage).toHaveBeenCalledWith(picture().url, 'marketpilot_library/w1', MAX);
    expect(canva.createDesign).toHaveBeenCalledWith(TOKEN, 'canva-asset');
    expect(repository.createOwnSession).toHaveBeenCalledWith(
      { workspaceId: 'w1', userId: 'u1' },
      expect.objectContaining({ sourceAssetId: assetId, canvaDesignId: 'design-1', canvaAssetId: 'canva-asset', idempotencyKey: key }),
    );
  });

  it('waits while Canva is still importing, then continues once it succeeds', async () => {
    const { service, canva } = setup();
    canva.uploadJob
      .mockResolvedValueOnce({ status: 'in_progress' })
      .mockResolvedValueOnce({ status: 'in_progress' })
      .mockResolvedValueOnce({ status: 'success', assetId: 'canva-asset' });
    await expect(service.createEditDesign(actor, assetId, key)).resolves.toMatchObject({ editUrl: expect.any(String) });
    expect(canva.uploadJob).toHaveBeenCalledTimes(3);
  });

  describe('idempotency', () => {
    it('a retry with the same key returns the existing session with a fresh link and creates no Canva design', async () => {
      const { service, repository, sessions, canva, storage } = setup();
      repository.findOwnSessionByKey.mockResolvedValue(existingSession());
      await expect(service.createEditDesign(actor, assetId, key)).resolves.toEqual({
        sessionId: 'a0000000-0000-4000-8000-000000000001',
        editUrl: 'https://www.canva.com/design/d1/edit?fresh=1',
      });
      expect(sessions.editUrlFor).toHaveBeenCalledTimes(1);
      expect(storage.downloadImage).not.toHaveBeenCalled();
      expect(canva.startAssetUpload).not.toHaveBeenCalled();
      expect(canva.createDesign).not.toHaveBeenCalled();
    });

    it('refuses a reused key for a different picture, without calling Canva', async () => {
      const { service, repository, sessions } = setup();
      repository.findOwnSessionByKey.mockResolvedValue(existingSession({ sourceAssetId: 'other-picture' }));
      const error = await failureOf(service.createEditDesign(actor, assetId, key));
      expect(error).toMatchObject({ status: 409, code: ErrorCode.Conflict });
      expect(sessions.editUrlFor).not.toHaveBeenCalled();
    });

    it('refuses a retry of a removed session', async () => {
      const { service, repository, sessions } = setup();
      repository.findOwnSessionByKey.mockResolvedValue(existingSession({ status: 'removed', removedAt: new Date() }));
      expect((await failureOf(service.createEditDesign(actor, assetId, key))).status).toBe(409);
      expect(sessions.editUrlFor).not.toHaveBeenCalled();
    });

    it('treats a parallel duplicate as a retry: logs the unused design ID and returns the session that won', async () => {
      const { service, repository, canva, sessions } = setup();
      const logError = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      repository.createOwnSession.mockRejectedValue(
        new Prisma.PrismaClientKnownRequestError('Unique constraint failed', { code: 'P2002', clientVersion: '6.19.3' }),
      );
      repository.findOwnSessionByKey
        .mockResolvedValueOnce(null)
        .mockResolvedValueOnce(existingSession());
      await expect(service.createEditDesign(actor, assetId, key)).resolves.toMatchObject({
        sessionId: 'a0000000-0000-4000-8000-000000000001',
      });
      expect(canva.createDesign).toHaveBeenCalledTimes(1);
      expect(sessions.editUrlFor).toHaveBeenCalledTimes(1);
      expect(logError).toHaveBeenCalledWith(expect.stringContaining('design-1'));
    });

    it('logs the design ID and fails when the session cannot be saved after Canva created the design', async () => {
      const { service, repository } = setup();
      const logError = jest.spyOn(Logger.prototype, 'error').mockImplementation(() => undefined);
      repository.createOwnSession.mockRejectedValue(new Error(`database unavailable ${TOKEN}`));
      const error = await failureOf(service.createEditDesign(actor, assetId, key));
      expect(error).toMatchObject({ status: 500 });
      expect(logError).toHaveBeenCalledWith(expect.stringContaining('design-1'));
      expect(error.message).not.toContain(TOKEN);
      expect(logError.mock.calls.flat().join(' ')).not.toContain(TOKEN);
    });
  });

  describe('authorization and ownership', () => {
    it('passes the role refusal through and does nothing else', async () => {
      const { service, assets, storage, connections, canva } = setup();
      assets.libraryImageForEdit.mockRejectedValue(
        new DomainError(ErrorCode.Forbidden, 'Your role can view the library but not change it', 403),
      );
      const error = await failureOf(service.createEditDesign({ ...actor, role: 'analyst' }, assetId, key));
      expect(error.status).toBe(403);
      expect(connections.accessToken).not.toHaveBeenCalled();
      expect(storage.downloadImage).not.toHaveBeenCalled();
      expect(canva.startAssetUpload).not.toHaveBeenCalled();
    });

    it('returns 404 for a picture that is missing, deleted or in another workspace', async () => {
      const { service, assets, storage } = setup();
      assets.libraryImageForEdit.mockResolvedValue(null);
      expect(await failureOf(service.createEditDesign(actor, assetId, key))).toMatchObject({ status: 404 });
      expect(storage.downloadImage).not.toHaveBeenCalled();
    });

    it('refuses a video before any network call', async () => {
      const { service, assets, storage } = setup();
      assets.libraryImageForEdit.mockResolvedValue(picture({ kind: 'video' }));
      expect((await failureOf(service.createEditDesign(actor, assetId, key))).status).toBe(422);
      expect(storage.downloadImage).not.toHaveBeenCalled();
    });

    it('refuses a picture over 10 MB from its stored size, before the connection or the download', async () => {
      const { service, assets, storage, connections } = setup();
      assets.libraryImageForEdit.mockResolvedValue(picture({ bytes: MAX + 1 }));
      expect((await failureOf(service.createEditDesign(actor, assetId, key))).status).toBe(422);
      expect(connections.accessToken).not.toHaveBeenCalled();
      expect(storage.downloadImage).not.toHaveBeenCalled();
    });

    it('passes a missing or expired Canva connection through as a reconnect request', async () => {
      const { service, connections, canva } = setup();
      connections.accessToken.mockRejectedValue(new DomainError(ErrorCode.Conflict, 'Reconnect Canva to continue', 409));
      expect((await failureOf(service.createEditDesign(actor, assetId, key))).status).toBe(409);
      expect(canva.startAssetUpload).not.toHaveBeenCalled();
    });
  });

  describe('download failures', () => {
    it.each([
      ['not_owned', 422],
      ['too_large', 422],
      ['unsupported_format', 422],
      ['unreachable', 502],
      ['rejected', 502],
    ] as const)('maps a %s download to HTTP %i and does not upload', async (reason, status) => {
      const { service, storage, canva } = setup();
      storage.downloadImage.mockRejectedValue(new MediaDownloadError(reason, null));
      expect((await failureOf(service.createEditDesign(actor, assetId, key))).status).toBe(status);
      expect(canva.startAssetUpload).not.toHaveBeenCalled();
    });
  });

  describe('upload and design failures', () => {
    it('maps a too-large rejection from Canva to 422', async () => {
      const { service, canva } = setup();
      canva.uploadJob.mockResolvedValue({ status: 'failed', code: 'file_too_big' });
      expect((await failureOf(service.createEditDesign(actor, assetId, key))).status).toBe(422);
    });

    it('maps an import failure from Canva to 502', async () => {
      const { service, canva } = setup();
      canva.uploadJob.mockResolvedValue({ status: 'failed', code: 'import_failed' });
      expect((await failureOf(service.createEditDesign(actor, assetId, key))).status).toBe(502);
    });

    it('maps a refused upload to 502 and keeps the token out of the error', async () => {
      const { service, canva } = setup();
      canva.startAssetUpload.mockRejectedValue(new CanvaApiError('rejected', 500));
      const error = await failureOf(service.createEditDesign(actor, assetId, key));
      expect(error.status).toBe(502);
      expect(error.message).not.toContain(TOKEN);
    });

    it('maps a rate limit from Canva to 429', async () => {
      const { service, canva } = setup();
      canva.startAssetUpload.mockRejectedValue(new CanvaApiError('rate_limited', 429));
      expect((await failureOf(service.createEditDesign(actor, assetId, key))).status).toBe(429);
    });

    it('asks for a reconnect when Canva rejects the access token', async () => {
      const { service, canva } = setup();
      canva.startAssetUpload.mockRejectedValue(new CanvaApiError('rejected', 401));
      expect(await failureOf(service.createEditDesign(actor, assetId, key))).toMatchObject({ status: 409, code: 'conflict' });
    });

    it('maps a design that cannot be created to 502 and saves no session', async () => {
      const { service, canva, repository } = setup();
      canva.createDesign.mockRejectedValue(new CanvaApiError('unreachable', null));
      expect((await failureOf(service.createEditDesign(actor, assetId, key))).status).toBe(502);
      expect(repository.createOwnSession).not.toHaveBeenCalled();
    });
  });

  describe('timeout', () => {
    it('stops with 504 when Canva has not finished by the deadline, and creates no design', async () => {
      const { service, canva } = setup({ pollMs: 0, maxPollMs: 0, maxWaitMs: 0 });
      canva.uploadJob.mockResolvedValue({ status: 'in_progress' });
      expect((await failureOf(service.createEditDesign(actor, assetId, key))).status).toBe(504);
      expect(canva.createDesign).not.toHaveBeenCalled();
    });
  });
});
