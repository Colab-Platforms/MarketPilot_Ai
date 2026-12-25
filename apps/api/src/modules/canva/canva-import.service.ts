import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { ErrorCode, MAX_IMAGE_BYTES, type CanvaImportResult } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { AssetsService, type LibraryImageSource } from '@/modules/assets';
import { MediaDownloadError, MediaStoragePort, type DownloadedImage } from '@/infra/storage';
import { CanvaApiClient } from './canva-api.client';
import { canvaCall } from './canva-errors';
import { CanvaConnectionService, type CanvaActor } from './canva-connection.service';
import { CanvaEditSessionService, linkValidFrom, ownerOf } from './canva-edit-session.service';
import { CanvaEditSessionRepository, type StoredCanvaSession } from './canva-edit-session.repository';
import { correlationStateOf, withReturnState } from './canva-return-state';

export interface CanvaImportTiming {
  pollMs: number;
  maxPollMs: number;
  maxWaitMs: number;
}
export const CANVA_IMPORT_TIMING = Symbol('CANVA_IMPORT_TIMING');
// Canva asks for polling with backoff, so the wait between checks doubles up to a cap.
export const DEFAULT_IMPORT_TIMING: CanvaImportTiming = { pollMs: 1_000, maxPollMs: 4_000, maxWaitMs: 30_000 };

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

@Injectable()
export class CanvaImportService {
  private readonly logger = new Logger(CanvaImportService.name);

  constructor(
    private readonly assets: AssetsService,
    private readonly storage: MediaStoragePort,
    private readonly connections: CanvaConnectionService,
    private readonly canva: CanvaApiClient,
    private readonly repository: CanvaEditSessionRepository,
    private readonly sessions: CanvaEditSessionService,
    @Inject(CANVA_IMPORT_TIMING) private readonly timing: CanvaImportTiming,
  ) {}

  // Copies a library picture into Canva as a new design and keeps a session for it. The library asset is only read.
  // A retry with the same key returns the existing session and creates no second Canva design.
  async createEditDesign(actor: CanvaActor, assetId: string, idempotencyKey: string): Promise<CanvaImportResult> {
    const existing = await this.repository.findOwnSessionByKey(ownerOf(actor), idempotencyKey);
    if (existing) return this.reuse(actor, existing, assetId);

    const picture = await this.assets.libraryImageForEdit(actor, assetId);
    if (!picture) throw new DomainError(ErrorCode.NotFound, 'That picture was not found', 404);
    if (picture.kind !== 'image') throw new DomainError(ErrorCode.Validation, 'Only pictures can be edited in Canva', 422);
    if (picture.bytes !== null && picture.bytes > MAX_IMAGE_BYTES) throw tooLarge();

    const token = await this.connections.accessToken(actor);
    const image = await this.download(picture);
    const jobId = await canvaCall(() => this.canva.startAssetUpload(token, image.bytes, uploadName(assetId)));
    const canvaAssetId = await this.awaitAsset(token, jobId);
    const design = await canvaCall(() => this.canva.createDesign(token, canvaAssetId));
    const sessionId = randomUUID();
    const editUrl = withReturnState(design.editUrl, correlationStateOf(actor.workspaceId, sessionId));
    return this.save(actor, { id: sessionId, assetId, canvaAssetId, canvaDesignId: design.designId, idempotencyKey }, editUrl);
  }

  private async save(
    actor: CanvaActor,
    session: { id: string; assetId: string; canvaAssetId: string; canvaDesignId: string; idempotencyKey: string },
    editUrl: string,
  ): Promise<CanvaImportResult> {
    try {
      const saved = await this.repository.createOwnSession(ownerOf(actor), {
        id: session.id,
        sourceAssetId: session.assetId,
        canvaAssetId: session.canvaAssetId,
        canvaDesignId: session.canvaDesignId,
        idempotencyKey: session.idempotencyKey,
        linkValidUntil: linkValidFrom(new Date()),
      });
      return { sessionId: saved.id, editUrl };
    } catch (cause) {
      if (cause instanceof Prisma.PrismaClientKnownRequestError && cause.code === 'P2002') {
        // A parallel request with the same key saved first. This design is now unused, so it is logged for cleanup.
        this.logger.error(`Canva design ${session.canvaDesignId} was created by a duplicate request; remove it by hand`);
        const winner = await this.repository.findOwnSessionByKey(ownerOf(actor), session.idempotencyKey);
        if (winner) return this.reuse(actor, winner, session.assetId);
      }
      this.logger.error(`Canva design ${session.canvaDesignId} was created but its session could not be saved; remove it by hand`);
      throw new DomainError(ErrorCode.Internal, 'Could not save the design. Try again.', 500);
    }
  }

  // A retry reuses the session it already made. It must be for the same picture, and it asks Canva for a fresh link.
  private async reuse(actor: CanvaActor, session: StoredCanvaSession, assetId: string): Promise<CanvaImportResult> {
    if (session.status === 'removed') {
      throw new DomainError(ErrorCode.Conflict, 'This design was already removed', 409);
    }
    if (session.sourceAssetId !== assetId) {
      throw new DomainError(ErrorCode.Conflict, 'This key was already used for another picture', 409);
    }
    const editUrl = await this.sessions.editUrlFor(actor, session);
    return { sessionId: session.id, editUrl };
  }

  private async download(picture: LibraryImageSource): Promise<DownloadedImage> {
    try {
      return await this.storage.downloadImage(picture.url, picture.folder, MAX_IMAGE_BYTES);
    } catch (cause) {
      if (!(cause instanceof MediaDownloadError)) throw cause;
      this.logger.warn(`Library picture download failed: ${cause.reason}`);
      throw mapDownloadError(cause);
    }
  }

  private async awaitAsset(token: string, jobId: string): Promise<string> {
    const deadline = Date.now() + this.timing.maxWaitMs;
    let delay = this.timing.pollMs;
    for (;;) {
      const state = await canvaCall(() => this.canva.uploadJob(token, jobId));
      if (state.status === 'success') return state.assetId;
      if (state.status === 'failed') throw uploadFailed(state.code);
      if (Date.now() + delay >= deadline) throw stillPreparing();
      await sleep(delay);
      delay = Math.min(delay * 2, this.timing.maxPollMs);
    }
  }
}

function uploadName(assetId: string): string {
  return `Library picture ${assetId.slice(0, 8)}`;
}

function tooLarge(): DomainError {
  return new DomainError(ErrorCode.Validation, 'Pictures must be 10 MB or smaller to edit in Canva', 422);
}

function stillPreparing(): DomainError {
  return new DomainError(ErrorCode.Internal, 'Canva is still preparing the picture. Try again in a moment.', 504);
}

function uploadFailed(code: string): DomainError {
  if (code === 'file_too_big') {
    return new DomainError(ErrorCode.Validation, 'Canva will not accept a picture this large', 422);
  }
  return new DomainError(ErrorCode.Internal, 'Canva could not import the picture. Try again.', 502);
}

function mapDownloadError(cause: MediaDownloadError): DomainError {
  switch (cause.reason) {
    case 'not_owned':
      return new DomainError(ErrorCode.Validation, 'This picture cannot be sent to Canva', 422);
    case 'too_large':
      return tooLarge();
    case 'unsupported_format':
      return new DomainError(ErrorCode.Validation, 'Canva can edit JPEG, PNG and WebP pictures', 422);
    case 'unreachable':
    case 'rejected':
      return new DomainError(ErrorCode.Internal, 'Could not read the picture from storage. Try again.', 502);
  }
}
