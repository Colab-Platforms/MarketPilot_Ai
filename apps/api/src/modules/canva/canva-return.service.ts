import { Inject, Injectable, Logger } from '@nestjs/common';
import type { JWTVerifyGetKey } from 'jose';
import { ConfigService } from '@nestjs/config';
import type { Env } from '@/config';
import { CanvaSaveService } from './canva-save.service';
import { CanvaEditSessionRepository } from './canva-edit-session.repository';
import { CanvaReturnTokenError, verifyReturnToken } from './canva-return-token';
import { correlationStateOf, parseCorrelationState } from './canva-return-state';

export const CANVA_RETURN_KEYS = Symbol('CANVA_RETURN_KEYS');

const describeError = (cause: unknown) =>
  cause instanceof Error ? `${cause.name}: ${cause.message.trim().split('\n').pop()}` : 'unknown error';

// What the browser is sent back with. 'edited' means the picture is in the Library and on the session. The other two
// tell the composer to say so, and manual save stays available.
export type CanvaReturnOutcome = { result: 'edited'; sessionId: string } | { result: 'edit-expired' } | { result: 'edit-failed' };

const FAILED: CanvaReturnOutcome = { result: 'edit-failed' };

// Handles Canva's Return button. The return is a browser redirect, so the signed token and the correlation state are
// the only proof of which session it is for. Ownership is then taken from that session row, and the save runs as its
// owner. Repeats are safe: a session that already has its picture is not exported again.
@Injectable()
export class CanvaReturnService {
  private readonly logger = new Logger(CanvaReturnService.name);

  constructor(
    private readonly repository: CanvaEditSessionRepository,
    private readonly saves: CanvaSaveService,
    private readonly config: ConfigService<Env, true>,
    @Inject(CANVA_RETURN_KEYS) private readonly keys: JWTVerifyGetKey,
  ) {}

  async handle(token: string | undefined): Promise<CanvaReturnOutcome> {
    const clientId = this.config.get('CANVA_CLIENT_ID', { infer: true });
    if (!token || !clientId) {
      this.logger.warn('Canva return refused: no token or no Client ID configured');
      return FAILED;
    }

    let claims;
    try {
      claims = await verifyReturnToken(token, clientId, this.keys);
    } catch (cause) {
      if (cause instanceof CanvaReturnTokenError && cause.reason === 'expired') return { result: 'edit-expired' };
      this.logger.warn(`Canva return refused: ${describeError(cause)}`);
      return FAILED;
    }

    const correlated = parseCorrelationState(claims.correlationState);
    if (!correlated || claims.correlationState !== correlationStateOf(correlated.workspaceId, correlated.sessionId)) {
      this.logger.warn('Canva return refused: correlation state does not name a session');
      return FAILED;
    }

    const session = await this.repository.findSessionInWorkspace(correlated.workspaceId, correlated.sessionId);
    if (!session || session.id !== correlated.sessionId || session.canvaDesignId !== claims.designId) {
      this.logger.warn('Canva return refused: the design does not belong to the session it names');
      return FAILED;
    }
    if (session.status !== 'active') {
      this.logger.warn(`Canva return refused: session is ${session.status}`);
      return FAILED;
    }
    if (session.resultAssetId) return { result: 'edited', sessionId: session.id };

    // The owner must still be a member. Save also checks the role before it exports, so an unauthorised owner never
    // causes a Canva export.
    const role = await this.repository.findMembershipRole(session.workspaceId, session.userId);
    if (!role) {
      this.logger.warn('Canva return refused: the session owner is no longer a member');
      return FAILED;
    }

    try {
      await this.saves.save({ workspaceId: session.workspaceId, userId: session.userId, role }, session.id);
      return { result: 'edited', sessionId: session.id };
    } catch (cause) {
      this.logger.error(`Canva return could not save the edit: ${describeError(cause)}`);
      return FAILED;
    }
  }
}
