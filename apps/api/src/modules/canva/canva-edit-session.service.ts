import { Injectable } from '@nestjs/common';
import {
  ErrorCode,
  type CanvaSession,
  type CanvaSessionList,
  type CanvaSessionOpenResult,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { CanvaApiClient, CanvaApiError } from './canva-api.client';
import { canvaFailure } from './canva-errors';
import { CanvaConnectionService, type CanvaActor } from './canva-connection.service';
import { correlationStateOf, withReturnState } from './canva-return-state';
import {
  CanvaEditSessionRepository,
  SESSION_PAGE_SIZE,
  type SessionCursor,
  type SessionOwner,
  type StoredCanvaSession,
} from './canva-edit-session.repository';

const DAY_MS = 24 * 60 * 60 * 1000;
// Canva says its link is valid for 30 days but not when that starts, so this is MarketPilot's estimate.
export const LINK_ESTIMATE_DAYS = 30;
export const linkValidFrom = (now: Date): Date => new Date(now.getTime() + LINK_ESTIMATE_DAYS * DAY_MS);

const notFound = () => new DomainError(ErrorCode.NotFound, 'That session was not found', 404);
const gone = () => new DomainError(ErrorCode.NotFound, 'This design is no longer available in Canva', 410);
const noAccess = () => new DomainError(ErrorCode.Forbidden, 'You no longer have access to this design in Canva', 409);

export const ownerOf = (actor: CanvaActor): SessionOwner => ({ workspaceId: actor.workspaceId, userId: actor.userId });

@Injectable()
export class CanvaEditSessionService {
  constructor(
    private readonly repository: CanvaEditSessionRepository,
    private readonly connections: CanvaConnectionService,
    private readonly canva: CanvaApiClient,
  ) {}

  async list(actor: CanvaActor, cursor: string | undefined): Promise<CanvaSessionList> {
    const rows = await this.repository.listOwnSessions(ownerOf(actor), decodeCursor(cursor));
    const page = rows.slice(0, SESSION_PAGE_SIZE);
    const last = page[page.length - 1];
    return {
      items: page.map(toSession),
      nextCursor: rows.length > SESSION_PAGE_SIZE && last ? encodeCursor(last) : null,
    };
  }

  // Requests a fresh edit link from Canva for the owner. The link is returned, never stored.
  async open(actor: CanvaActor, sessionId: string): Promise<CanvaSessionOpenResult> {
    const session = await this.repository.findOwnSession(ownerOf(actor), sessionId);
    if (!session || session.status === 'removed') throw notFound();
    if (session.status === 'unavailable') throw gone();
    return { editUrl: await this.editUrlFor(actor, session) };
  }

  // Marks the session removed. The Canva design is left in place, because deleting it is not verified yet.
  async remove(actor: CanvaActor, sessionId: string): Promise<void> {
    const removed = await this.repository.markOwnSessionRemoved(ownerOf(actor), sessionId, new Date());
    if (removed) return;
    if (!(await this.repository.findOwnSession(ownerOf(actor), sessionId))) throw notFound();
  }

  // Only Canva decides whether a design still exists. A session is marked unavailable only on Canva's
  // design_not_found. Rate limits, network errors and token problems leave the status alone.
  async editUrlFor(actor: CanvaActor, session: StoredCanvaSession): Promise<string> {
    const owner = ownerOf(actor);
    const token = await this.connections.accessToken(actor);
    let editUrl: string;
    try {
      editUrl = await this.canva.getDesignEditUrl(token, session.canvaDesignId);
    } catch (cause) {
      if (!(cause instanceof CanvaApiError)) throw cause;
      if (cause.status === 404 && cause.code === 'design_not_found') {
        await this.repository.markOwnSessionUnavailable(owner, session.id);
        throw gone();
      }
      if (cause.reason === 'rejected' && cause.status === 403) throw noAccess();
      throw canvaFailure(cause);
    }
    const now = new Date();
    await this.repository.touchOwnSession(owner, session.id, now, linkValidFrom(now));
    return withReturnState(editUrl, correlationStateOf(actor.workspaceId, session.id));
  }
}

function toSession(session: StoredCanvaSession): CanvaSession {
  return {
    id: session.id,
    status: session.status,
    assetId: session.sourceAssetId,
    createdAt: session.createdAt.toISOString(),
    linkValidUntil: session.linkValidUntil.toISOString(),
    resultAssetId: session.resultAssetId,
    lastOpenedAt: session.lastOpenedAt?.toISOString() ?? null,
    removedAt: session.removedAt?.toISOString() ?? null,
  };
}

// The cursor is opaque to the client: the position of the last row returned.
function encodeCursor(session: StoredCanvaSession): string {
  return Buffer.from(`${session.createdAt.toISOString()}|${session.id}`, 'utf8').toString('base64url');
}

function decodeCursor(raw: string | undefined): SessionCursor | null {
  if (!raw) return null;
  const [iso, id] = Buffer.from(raw, 'base64url').toString('utf8').split('|');
  const createdAt = new Date(iso ?? '');
  if (!id || Number.isNaN(createdAt.getTime())) throw new DomainError(ErrorCode.Validation, 'Invalid page cursor', 400);
  return { createdAt, id };
}
