import { Inject, Injectable, Logger, Optional } from '@nestjs/common';
import { CANVA_SCOPES, ErrorCode, type CanvaStatus, type WorkspaceRole } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { CanvaFlowSigner, CANVA_FLOW_TTL_SECONDS, type CanvaFlow } from './canva-flow';
import { CanvaOAuthClient, CanvaOAuthError, type CanvaTokens } from './canva-oauth.client';
import { CanvaTokenCipher } from './canva-token-cipher';
import {
  CANVA_CONNECTION_STORE,
  type CanvaConnectionStore,
  type RefreshClaim,
  type StoredCanvaConnection,
} from './canva-connection.store';

const CONNECT_ROLES: ReadonlySet<WorkspaceRole> = new Set(['owner', 'admin', 'manager', 'creator']);

// Timing for the refresh lease. The lease must outlive one Canva request (the OAuth client times out at 15 s),
// so an instance that is still waiting for Canva cannot lose its lease to another instance.
export interface CanvaRefreshTiming {
  leaseMs: number;
  pollMs: number;
  maxWaitMs: number;
}
export const CANVA_REFRESH_TIMING = Symbol('CANVA_REFRESH_TIMING');
export const DEFAULT_REFRESH_TIMING: CanvaRefreshTiming = { leaseMs: 30_000, pollMs: 250, maxWaitMs: 10_000 };

// An access token this close to expiry is refreshed before use.
const REFRESH_BEFORE_MS = 60_000;

export interface CanvaActor {
  workspaceId: string;
  userId: string;
  role: WorkspaceRole;
}

const unavailable = () => new DomainError(ErrorCode.Internal, 'Canva is not set up on this server', 503);
const reconnect = () => new DomainError(ErrorCode.Conflict, 'Reconnect Canva to continue', 409);
const busy = () => new DomainError(ErrorCode.Internal, 'Canva is busy right now. Try again in a moment.', 503);

// Only the last line of an error: nothing that could carry a token is logged.
const describe = (cause: unknown) =>
  cause instanceof Error ? `${cause.name}: ${cause.message.trim().split('\n').pop()}` : 'unknown error';

const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));

@Injectable()
export class CanvaConnectionService {
  private readonly logger = new Logger(CanvaConnectionService.name);
  private readonly timing: CanvaRefreshTiming;
  // Shares a refresh between parallel requests inside one process. The lease in the store covers other processes.
  private readonly pending = new Map<string, Promise<string>>();

  constructor(
    private readonly oauth: CanvaOAuthClient,
    private readonly flows: CanvaFlowSigner,
    private readonly cipher: CanvaTokenCipher,
    @Inject(CANVA_CONNECTION_STORE) private readonly store: CanvaConnectionStore,
    @Optional() @Inject(CANVA_REFRESH_TIMING) timing?: CanvaRefreshTiming,
  ) {
    this.timing = timing ?? DEFAULT_REFRESH_TIMING;
  }

  get enabled(): boolean {
    return this.oauth.enabled && this.cipher.enabled && this.store.available;
  }

  async status(actor: CanvaActor): Promise<CanvaStatus> {
    const row = this.store.available ? await this.store.find(actor.workspaceId, actor.userId) : null;
    return {
      available: this.enabled,
      status: row ? (row.status === 'connected' ? 'connected' : 'needs_reconnect') : 'none',
      connectedAt: row ? row.connectedAt.toISOString() : null,
    };
  }

  // Returns the consent URL. The flow cookie goes back to the caller, so the callback can check it.
  async begin(actor: CanvaActor): Promise<{ url: string; cookie: string; maxAgeMs: number }> {
    if (!CONNECT_ROLES.has(actor.role)) {
      throw new DomainError(ErrorCode.Forbidden, 'Your role cannot connect Canva', 403);
    }
    if (!this.enabled) throw unavailable();
    const { state, verifier, cookie } = await this.flows.sign({ workspaceId: actor.workspaceId, userId: actor.userId });
    return { url: this.oauth.authorizeUrl(state, verifier), cookie, maxAgeMs: CANVA_FLOW_TTL_SECONDS * 1000 };
  }

  async complete(code: string, flow: CanvaFlow): Promise<void> {
    if (!this.enabled) throw unavailable();
    const tokens = await this.oauth.exchangeCode(code, flow.verifier);
    await this.store.save({
      workspaceId: flow.workspaceId,
      userId: flow.userId,
      ...this.encrypted(tokens),
      scopes: [...CANVA_SCOPES],
      connectedAt: new Date(),
    });
  }

  // A usable access token for this member, refreshed when it is close to expiry.
  accessToken(actor: CanvaActor): Promise<string> {
    const key = `${actor.workspaceId}:${actor.userId}`;
    const pending = this.pending.get(key);
    if (pending) return pending;
    const job = this.currentAccessToken(actor).finally(() => this.pending.delete(key));
    this.pending.set(key, job);
    return job;
  }

  async disconnect(actor: CanvaActor): Promise<void> {
    const row = this.store.available ? await this.store.find(actor.workspaceId, actor.userId) : null;
    if (!row) return;
    try {
      await this.oauth.revoke(this.cipher.decrypt(row.encryptedRefreshToken));
    } catch (cause) {
      // The local tokens are removed either way. A failed revoke is logged for follow-up, and the owner can
      // also remove the app in Canva's settings.
      this.logger.warn(`Canva revoke failed: ${describe(cause)}`);
    }
    await this.store.remove(actor.workspaceId, actor.userId);
  }

  // Called before a member's membership is removed. The database would delete the connection row, but that does
  // not revoke Canva's consent, so the revoke has to happen first.
  revokeForMember(actor: CanvaActor): Promise<void> {
    return this.disconnect(actor);
  }

  private async currentAccessToken(actor: CanvaActor): Promise<string> {
    if (!this.enabled) throw unavailable();
    const deadline = Date.now() + this.timing.maxWaitMs;
    for (;;) {
      const row = await this.store.find(actor.workspaceId, actor.userId);
      if (!row) throw new DomainError(ErrorCode.Conflict, 'Connect Canva first', 409);
      if (row.status !== 'connected') throw reconnect();
      if (this.isFresh(row)) return this.cipher.decrypt(row.encryptedAccessToken);

      const now = new Date();
      const claim = await this.store.claimRefresh(actor.workspaceId, actor.userId, now, new Date(now.getTime() + this.timing.leaseMs));
      if (claim) return this.refreshWithLease(actor, claim);

      // Another instance holds the lease. Wait for it to finish, then read the result again.
      if (Date.now() >= deadline) throw busy();
      await sleep(this.timing.pollMs);
    }
  }

  private isFresh(row: StoredCanvaConnection): boolean {
    return row.accessExpiresAt.getTime() - Date.now() > REFRESH_BEFORE_MS;
  }

  private async refreshWithLease(actor: CanvaActor, claim: RefreshClaim): Promise<string> {
    let tokens: CanvaTokens;
    try {
      tokens = await this.oauth.refresh(this.cipher.decrypt(claim.encryptedRefreshToken));
    } catch (cause) {
      if (cause instanceof CanvaOAuthError && cause.reason === 'invalid_grant') {
        // The grant is gone, for example after the owner removed access in Canva. Only a new connection fixes it.
        await this.store.endRefresh(actor.workspaceId, actor.userId, { needsReconnect: true });
        throw reconnect();
      }
      // A timeout, an unreachable host or a bad response: release the lease so the next request can try again.
      await this.store.endRefresh(actor.workspaceId, actor.userId, { needsReconnect: false });
      this.logger.warn(`Canva refresh failed: ${describe(cause)}`);
      throw new DomainError(ErrorCode.Internal, 'Canva did not respond. Try again in a moment.', 502);
    }

    const committed = await this.store.commitRefresh(actor.workspaceId, actor.userId, claim.tokenVersion, this.encrypted(tokens));
    if (!committed) {
      // The version moved while we held the lease. That should not happen, so it is logged and the rotated tokens
      // from this attempt are discarded rather than written over the other writer's.
      this.logger.error('Canva refresh lost its token version while holding the lease');
      await this.store.endRefresh(actor.workspaceId, actor.userId, { needsReconnect: false });
      throw new DomainError(ErrorCode.Conflict, 'Canva connection changed. Try again.', 409);
    }
    return tokens.accessToken;
  }

  private encrypted(tokens: CanvaTokens) {
    return {
      encryptedAccessToken: this.cipher.encrypt(tokens.accessToken),
      encryptedRefreshToken: this.cipher.encrypt(tokens.refreshToken),
      accessExpiresAt: tokens.expiresAt,
    };
  }
}
