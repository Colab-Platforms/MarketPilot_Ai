// Where a workspace member's Canva connection is kept. Each member connects their own Canva account, because
// Canva designs belong to the Canva user. Every method is scoped to one workspace and one member.
export interface StoredCanvaConnection {
  workspaceId: string;
  userId: string;
  encryptedAccessToken: string;
  encryptedRefreshToken: string;
  accessExpiresAt: Date;
  scopes: string[];
  status: 'connected' | 'needs_reconnect';
  connectedAt: Date;
  tokenVersion: number;
  refreshLeaseUntil: Date | null;
}

export interface NewCanvaConnection {
  workspaceId: string;
  userId: string;
  encryptedAccessToken: string;
  encryptedRefreshToken: string;
  accessExpiresAt: Date;
  scopes: string[];
  connectedAt: Date;
}

export interface RefreshClaim {
  tokenVersion: number;
  encryptedRefreshToken: string;
}

export interface RotatedTokens {
  encryptedAccessToken: string;
  encryptedRefreshToken: string;
  accessExpiresAt: Date;
}

export interface CanvaConnectionStore {
  readonly available: boolean;
  find(workspaceId: string, userId: string): Promise<StoredCanvaConnection | null>;
  // Creates the connection, or replaces it on reconnect. A reconnect bumps the version, so a refresh that
  // was running against the old connection cannot commit over the new one.
  save(connection: NewCanvaConnection): Promise<void>;
  // Takes the refresh lease when nobody holds an unexpired one. Returns what the holder needs, or null.
  claimRefresh(workspaceId: string, userId: string, now: Date, leaseUntil: Date): Promise<RefreshClaim | null>;
  // Writes rotated tokens only if the version is still the one the claim saw. Clears the lease.
  commitRefresh(workspaceId: string, userId: string, expectedVersion: number, tokens: RotatedTokens): Promise<boolean>;
  // Releases the lease after a failed refresh. With needsReconnect, also marks the connection as dead.
  endRefresh(workspaceId: string, userId: string, outcome: { needsReconnect: boolean }): Promise<void>;
  remove(workspaceId: string, userId: string): Promise<void>;
}

export const CANVA_CONNECTION_STORE = Symbol('CANVA_CONNECTION_STORE');
