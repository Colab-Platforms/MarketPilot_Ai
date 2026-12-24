import { randomUUID } from 'node:crypto';
import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErrorCode, type CanvaSaveResult } from '@marketpilot/contracts';
import type { Env } from '@/config';
import { DomainError } from '@/common';
import { AssetsService, type LibraryImageSource } from '@/modules/assets';
import { CanvaConnectionService, type CanvaActor } from './canva-connection.service';
import { CanvaEditSessionRepository, type SaveLimits, type SessionOwner } from './canva-edit-session.repository';
import { ownerOf } from './canva-edit-session.service';
import { CanvaExportService } from './canva-export.service';
import { CanvaExportDownloadError, downloadExportedPng, parseAllowedExportHosts } from './canva-export-download';

// Per-user and per-workspace limits on saving. Saved copies count even after they are removed, so deleting a copy does
// not reset a limit. Saves still running count too, so parallel saves cannot pass a limit together.
export const CANVA_SAVES_PER_USER_PER_HOUR = 20;
export const CANVA_SAVES_PER_WORKSPACE_PER_DAY = 100;
export const SAVE_LIMITS: SaveLimits = {
  perUserPerHour: CANVA_SAVES_PER_USER_PER_HOUR,
  perWorkspacePerDay: CANVA_SAVES_PER_WORKSPACE_PER_DAY,
};
// Longer than a whole save (export of up to about 60 s, download of up to 30 s, upload of up to 60 s), so a live save
// keeps its lease. A save that dies loses it after five minutes.
export const CANVA_SAVE_LEASE_MS = 5 * 60 * 1000;

const notFound = () => new DomainError(ErrorCode.NotFound, 'That session was not found', 404);
const gone = () => new DomainError(ErrorCode.NotFound, 'This design is no longer available in Canva', 410);
const originalGone = () =>
  new DomainError(ErrorCode.Validation, 'The original picture was deleted, so this design cannot be saved', 422);
const busy = () =>
  new DomainError(ErrorCode.Conflict, 'This design is already being saved. Try again in a moment.', 409);
const changed = () => new DomainError(ErrorCode.Conflict, 'This design changed while it was being saved. Try again.', 409);

@Injectable()
export class CanvaSaveService {
  private readonly logger = new Logger(CanvaSaveService.name);
  // Parallel requests for one session inside this process share one save. Across processes, the lease decides.
  private readonly inflight = new Map<string, Promise<CanvaSaveResult>>();

  constructor(
    private readonly repository: CanvaEditSessionRepository,
    private readonly assets: AssetsService,
    private readonly connections: CanvaConnectionService,
    private readonly exports: CanvaExportService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  save(actor: CanvaActor, sessionId: string): Promise<CanvaSaveResult> {
    const key = `${actor.workspaceId}:${sessionId}`;
    const pending = this.inflight.get(key);
    if (pending) return pending;
    const job = this.run(actor, sessionId).finally(() => this.inflight.delete(key));
    this.inflight.set(key, job);
    return job;
  }

  private async run(actor: CanvaActor, sessionId: string): Promise<CanvaSaveResult> {
    const owner = ownerOf(actor);
    const session = await this.repository.findOwnSession(owner, sessionId);
    if (!session || session.status === 'removed') throw notFound();
    if (session.status === 'unavailable') throw gone();

    // The reservation takes the lease and the limit places in one locked step. Nothing after it may run in parallel
    // for this session, and only the holder of this token may record a copy.
    const token = randomUUID();
    const now = new Date();
    const reservation = await this.repository.reserveOwnSave(
      owner,
      sessionId,
      now,
      { token, until: new Date(now.getTime() + CANVA_SAVE_LEASE_MS) },
      SAVE_LIMITS,
    );
    if (reservation.kind === 'not_found') throw notFound();
    if (reservation.kind === 'busy') throw busy();
    if (reservation.kind === 'user_limit') {
      throw new DomainError(ErrorCode.RateLimited, 'You have saved many designs in the last hour. Try again later.', 429);
    }
    if (reservation.kind === 'workspace_limit') {
      throw new DomainError(ErrorCode.RateLimited, 'This workspace has reached its daily limit for saving Canva designs.', 429);
    }
    if (reservation.kind === 'already_saved') {
      const asset = await this.assets.libraryAssetOf(actor.workspaceId, reservation.assetId);
      if (!asset) throw busy();
      return { asset };
    }

    try {
      return await this.saveCopy(actor, owner, session.id, session.sourceAssetId, session.canvaDesignId, token);
    } catch (cause) {
      await this.releaseLease(owner, sessionId, token);
      throw cause;
    }
  }

  private async saveCopy(
    actor: CanvaActor,
    owner: SessionOwner,
    sessionId: string,
    sourceAssetId: string | null,
    designId: string,
    token: string,
  ): Promise<CanvaSaveResult> {
    const source = sourceAssetId ? await this.assets.libraryImageForEdit(actor, sourceAssetId) : null;
    if (!source || source.kind !== 'image') throw originalGone();

    const accessToken = await this.connections.accessToken(actor);
    const downloadUrl = await this.exports.exportPng(accessToken, designId);
    const bytes = await this.download(downloadUrl);
    const asset = await this.store(actor, source, bytes);

    const recorded = await this.repository.recordOwnSaveResult(owner, sessionId, token, asset.id);
    if (recorded) return { asset };
    // The lease was taken over, so this copy must not stay in the Library. Its file is not deleted from storage.
    await this.assets.removeAssetInWorkspace(actor.workspaceId, asset.id);
    throw changed();
  }

  private async releaseLease(owner: SessionOwner, sessionId: string, token: string): Promise<void> {
    try {
      await this.repository.releaseOwnSaveLease(owner, sessionId, token);
    } catch {
      // The lease expires on its own after five minutes. The save's own error is what the caller needs to see.
      this.logger.warn('Releasing a Canva save lease failed; it will expire on its own');
    }
  }

  // Fails closed: with no verified download host configured, nothing is downloaded.
  private async download(downloadUrl: string): Promise<Buffer> {
    const hosts = parseAllowedExportHosts(this.config.get('CANVA_EXPORT_DOWNLOAD_HOSTS', { infer: true }));
    try {
      return await downloadExportedPng(downloadUrl, hosts);
    } catch (cause) {
      if (!(cause instanceof CanvaExportDownloadError)) throw cause;
      this.logger.warn(`Canva export download refused: ${cause.reason}`);
      throw downloadFailure(cause);
    }
  }

  private async store(actor: CanvaActor, source: LibraryImageSource, bytes: Buffer) {
    try {
      return await this.assets.saveCanvaExport(actor, {
        brandId: source.brandId,
        createdByUserId: actor.userId,
        bytes,
      });
    } catch (cause) {
      if (cause instanceof DomainError) throw cause;
      this.logger.warn('Saving the edited picture to media storage failed');
      throw new DomainError(ErrorCode.Internal, 'Could not store the edited picture. Try again.', 502);
    }
  }
}

function downloadFailure(cause: CanvaExportDownloadError): DomainError {
  switch (cause.reason) {
    case 'not_configured':
      return new DomainError(ErrorCode.Internal, 'Saving edited pictures is not available yet', 503);
    case 'too_large':
      return new DomainError(ErrorCode.Validation, 'The exported design is larger than 10 MB', 422);
    case 'not_png':
      return new DomainError(ErrorCode.Internal, 'Canva did not return a PNG file. Try again.', 502);
    case 'unreachable':
    case 'rejected':
      return new DomainError(ErrorCode.Internal, 'Could not download the exported design. Try again.', 502);
    default:
      return new DomainError(ErrorCode.Internal, 'Canva returned a download address that cannot be used', 502);
  }
}
