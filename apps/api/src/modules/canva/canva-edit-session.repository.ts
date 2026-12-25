import { Injectable } from '@nestjs/common';
import type { WorkspaceRole } from '@marketpilot/contracts';
import { PrismaService } from '@/infra/prisma';

export type CanvaSessionState = 'active' | 'removed' | 'unavailable';

// Every method takes the owner. There is no method that reads a session by workspace alone or by ID alone, so one
// member cannot reach another member's session through this repository, whatever the caller's role.
export interface SessionOwner {
  workspaceId: string;
  userId: string;
}

export interface StoredCanvaSession {
  id: string;
  workspaceId: string;
  userId: string;
  sourceAssetId: string | null;
  resultAssetId: string | null;
  canvaAssetId: string | null;
  canvaDesignId: string;
  status: CanvaSessionState;
  linkValidUntil: Date;
  idempotencyKey: string;
  lastOpenedAt: Date | null;
  removedAt: Date | null;
  createdAt: Date;
  saveLeaseToken: string | null;
  saveLeaseUntil: Date | null;
}

export interface NewCanvaSession {
  // Chosen before the row exists, because Canva's edit address carries it back to us.
  id?: string;
  sourceAssetId: string;
  canvaAssetId: string;
  canvaDesignId: string;
  idempotencyKey: string;
  linkValidUntil: Date;
}

export interface SessionCursor {
  createdAt: Date;
  id: string;
}

export interface SaveLimits {
  perUserPerHour: number;
  perWorkspacePerDay: number;
}

export type SaveReservation =
  | { kind: 'reserved' }
  | { kind: 'not_found' }
  | { kind: 'busy' }
  | { kind: 'already_saved'; assetId: string }
  | { kind: 'user_limit' }
  | { kind: 'workspace_limit' };

export const SESSION_PAGE_SIZE = 50;
const HOUR_MS = 60 * 60 * 1000;
const DAY_MS = 24 * HOUR_MS;

@Injectable()
export class CanvaEditSessionRepository {
  constructor(private readonly prisma: PrismaService) {}

  findOwnSession(owner: SessionOwner, sessionId: string): Promise<StoredCanvaSession | null> {
    return this.prisma.withTenant(owner.workspaceId, async (tx) => {
      const row = await tx.canvaEditSession.findFirst({
        where: { id: sessionId, workspaceId: owner.workspaceId, userId: owner.userId },
      });
      return row ? toStored(row) : null;
    });
  }

  findOwnSessionByKey(owner: SessionOwner, idempotencyKey: string): Promise<StoredCanvaSession | null> {
    return this.prisma.withTenant(owner.workspaceId, async (tx) => {
      const row = await tx.canvaEditSession.findFirst({
        where: { idempotencyKey, workspaceId: owner.workspaceId, userId: owner.userId },
      });
      return row ? toStored(row) : null;
    });
  }

  // Newest first. One extra row is fetched so the caller knows whether another page exists.
  listOwnSessions(owner: SessionOwner, after: SessionCursor | null): Promise<StoredCanvaSession[]> {
    return this.prisma.withTenant(owner.workspaceId, async (tx) => {
      const rows = await tx.canvaEditSession.findMany({
        where: {
          workspaceId: owner.workspaceId,
          userId: owner.userId,
          ...(after && {
            OR: [{ createdAt: { lt: after.createdAt } }, { createdAt: after.createdAt, id: { lt: after.id } }],
          }),
        },
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        take: SESSION_PAGE_SIZE + 1,
      });
      return rows.map(toStored);
    });
  }

  // Throws Prisma's unique-constraint error (P2002) when the same key already exists for this owner. The caller
  // handles that as a retry, not as a failure.
  // Reads a session for a return from Canva. The caller has already verified Canva's signature and the correlation
  // state, so this finds the session by its workspace and ID only.
  findSessionInWorkspace(workspaceId: string, sessionId: string): Promise<StoredCanvaSession | null> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const row = await tx.canvaEditSession.findFirst({ where: { id: sessionId, workspaceId } });
      return row ? toStored(row) : null;
    });
  }

  findMembershipRole(workspaceId: string, userId: string): Promise<WorkspaceRole | null> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const membership = await tx.membership.findFirst({ where: { workspaceId, userId }, select: { role: true } });
      return membership?.role ?? null;
    });
  }

  createOwnSession(owner: SessionOwner, session: NewCanvaSession): Promise<StoredCanvaSession> {
    return this.prisma.withTenant(owner.workspaceId, async (tx) => {
      const row = await tx.canvaEditSession.create({
        data: {
          ...(session.id ? { id: session.id } : {}),
          workspaceId: owner.workspaceId,
          userId: owner.userId,
          sourceAssetId: session.sourceAssetId,
          canvaAssetId: session.canvaAssetId,
          canvaDesignId: session.canvaDesignId,
          idempotencyKey: session.idempotencyKey,
          linkValidUntil: session.linkValidUntil,
          status: 'active',
        },
      });
      return toStored(row);
    });
  }

  // Records a reopen only while the session is still active, so a concurrent removal is not undone.
  async touchOwnSession(owner: SessionOwner, sessionId: string, now: Date, linkValidUntil: Date): Promise<void> {
    await this.prisma.withTenant(owner.workspaceId, (tx) =>
      tx.canvaEditSession.updateMany({
        where: { id: sessionId, workspaceId: owner.workspaceId, userId: owner.userId, status: 'active' },
        data: { lastOpenedAt: now, linkValidUntil },
      }),
    );
  }

  async markOwnSessionUnavailable(owner: SessionOwner, sessionId: string): Promise<void> {
    await this.prisma.withTenant(owner.workspaceId, (tx) =>
      tx.canvaEditSession.updateMany({
        where: { id: sessionId, workspaceId: owner.workspaceId, userId: owner.userId, status: 'active' },
        data: { status: 'unavailable' },
      }),
    );
  }

  // Returns true when this call removed the session, false when it was already removed or is not the owner's.
  async markOwnSessionRemoved(owner: SessionOwner, sessionId: string, now: Date): Promise<boolean> {
    const result = await this.prisma.withTenant(owner.workspaceId, (tx) =>
      tx.canvaEditSession.updateMany({
        where: {
          id: sessionId,
          workspaceId: owner.workspaceId,
          userId: owner.userId,
          status: { not: 'removed' },
        },
        data: { status: 'removed', removedAt: now },
      }),
    );
    return result.count === 1;
  }

  // One save's reservation, decided under the workspace row lock. The lock makes the limit counts and the lease write a
  // single step per workspace, so parallel saves cannot all pass a limit that only one of them should pass. Saved
  // copies count even after they are removed, and so do the leases of saves still running.
  async reserveOwnSave(
    owner: SessionOwner,
    sessionId: string,
    now: Date,
    lease: { token: string; until: Date },
    limits: SaveLimits,
  ): Promise<SaveReservation> {
    return this.prisma.withTenant(owner.workspaceId, async (tx) => {
      await tx.$queryRaw`SELECT id FROM workspace WHERE id = ${owner.workspaceId}::uuid FOR UPDATE`;
      const session = await tx.canvaEditSession.findFirst({
        where: { id: sessionId, workspaceId: owner.workspaceId, userId: owner.userId, status: 'active' },
        select: { resultAssetId: true, saveLeaseUntil: true },
      });
      if (!session) return { kind: 'not_found' };
      if (session.saveLeaseUntil && session.saveLeaseUntil > now) return { kind: 'busy' };
      if (session.resultAssetId) {
        const live = await tx.asset.findFirst({
          where: { id: session.resultAssetId, workspaceId: owner.workspaceId, deletedAt: null },
          select: { id: true },
        });
        if (live) return { kind: 'already_saved', assetId: live.id };
      }

      const hourAgo = new Date(now.getTime() - HOUR_MS);
      const dayAgo = new Date(now.getTime() - DAY_MS);
      const userSaves =
        (await tx.asset.count({
          where: { workspaceId: owner.workspaceId, source: 'canva', createdByUserId: owner.userId, createdAt: { gte: hourAgo } },
        })) +
        (await tx.canvaEditSession.count({
          where: { workspaceId: owner.workspaceId, userId: owner.userId, saveLeaseUntil: { gt: now } },
        }));
      if (userSaves >= limits.perUserPerHour) return { kind: 'user_limit' };

      const workspaceSaves =
        (await tx.asset.count({
          where: { workspaceId: owner.workspaceId, source: 'canva', createdAt: { gte: dayAgo } },
        })) +
        (await tx.canvaEditSession.count({
          where: { workspaceId: owner.workspaceId, saveLeaseUntil: { gt: now } },
        }));
      if (workspaceSaves >= limits.perWorkspacePerDay) return { kind: 'workspace_limit' };

      const leased = await tx.canvaEditSession.updateMany({
        where: { id: sessionId, workspaceId: owner.workspaceId, userId: owner.userId, status: 'active' },
        data: { saveLeaseToken: lease.token, saveLeaseUntil: lease.until },
      });
      return leased.count === 1 ? { kind: 'reserved' } : { kind: 'not_found' };
    });
  }

  // Records the copy this save made, and frees the lease, in one write. It applies only to the save that holds the
  // lease: a save whose lease was taken over matches nothing and must not record its copy. Returns false in that case.
  async recordOwnSaveResult(owner: SessionOwner, sessionId: string, token: string, assetId: string): Promise<boolean> {
    const result = await this.prisma.withTenant(owner.workspaceId, (tx) =>
      tx.canvaEditSession.updateMany({
        where: {
          id: sessionId,
          workspaceId: owner.workspaceId,
          userId: owner.userId,
          status: 'active',
          saveLeaseToken: token,
        },
        data: { resultAssetId: assetId, saveLeaseToken: null, saveLeaseUntil: null },
      }),
    );
    return result.count === 1;
  }

  // Frees the lease after a save that did not record a copy, but only if this save still holds it.
  async releaseOwnSaveLease(owner: SessionOwner, sessionId: string, token: string): Promise<void> {
    await this.prisma.withTenant(owner.workspaceId, (tx) =>
      tx.canvaEditSession.updateMany({
        where: { id: sessionId, workspaceId: owner.workspaceId, userId: owner.userId, saveLeaseToken: token },
        data: { saveLeaseToken: null, saveLeaseUntil: null },
      }),
    );
  }
}

interface SessionRow {
  id: string;
  workspaceId: string;
  userId: string;
  sourceAssetId: string | null;
  resultAssetId: string | null;
  canvaAssetId: string | null;
  canvaDesignId: string;
  status: CanvaSessionState;
  linkValidUntil: Date;
  idempotencyKey: string;
  lastOpenedAt: Date | null;
  removedAt: Date | null;
  createdAt: Date;
  saveLeaseToken: string | null;
  saveLeaseUntil: Date | null;
}

function toStored(row: SessionRow): StoredCanvaSession {
  return {
    id: row.id,
    workspaceId: row.workspaceId,
    userId: row.userId,
    sourceAssetId: row.sourceAssetId,
    resultAssetId: row.resultAssetId,
    canvaAssetId: row.canvaAssetId,
    canvaDesignId: row.canvaDesignId,
    status: row.status,
    linkValidUntil: row.linkValidUntil,
    idempotencyKey: row.idempotencyKey,
    lastOpenedAt: row.lastOpenedAt,
    removedAt: row.removedAt,
    createdAt: row.createdAt,
    saveLeaseToken: row.saveLeaseToken,
    saveLeaseUntil: row.saveLeaseUntil,
  };
}
