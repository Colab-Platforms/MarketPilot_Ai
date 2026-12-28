import { Injectable } from '@nestjs/common';
import { PrismaService } from '@/infra/prisma';
import type {
  CanvaConnectionStore,
  NewCanvaConnection,
  RefreshClaim,
  RotatedTokens,
  StoredCanvaConnection,
} from './canva-connection.store';

// Each change is one conditional UPDATE. The condition is part of the WHERE clause, so two instances can never
// both win the same lease or commit over the same token version. Every call runs inside withTenant, so row-level
// security also applies.
@Injectable()
export class PrismaCanvaConnectionStore implements CanvaConnectionStore {
  readonly available = true;

  constructor(private readonly prisma: PrismaService) {}

  find(workspaceId: string, userId: string): Promise<StoredCanvaConnection | null> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const row = await tx.canvaConnection.findFirst({ where: { workspaceId, userId } });
      return row
        ? {
            workspaceId: row.workspaceId,
            userId: row.userId,
            encryptedAccessToken: row.encryptedAccessToken,
            encryptedRefreshToken: row.encryptedRefreshToken,
            accessExpiresAt: row.accessExpiresAt,
            scopes: row.scopes,
            status: row.status,
            connectedAt: row.connectedAt,
            tokenVersion: row.tokenVersion,
            refreshLeaseUntil: row.refreshLeaseUntil,
          }
        : null;
    });
  }

  async save(connection: NewCanvaConnection): Promise<void> {
    const { workspaceId, userId, ...fields } = connection;
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.canvaConnection.upsert({
        where: { workspaceId_userId: { workspaceId, userId } },
        create: { workspaceId, userId, ...fields, status: 'connected', tokenVersion: 0, refreshLeaseUntil: null },
        update: {
          ...fields,
          status: 'connected',
          tokenVersion: { increment: 1 },
          refreshLeaseUntil: null,
        },
      }),
    );
  }

  async claimRefresh(workspaceId: string, userId: string, now: Date, leaseUntil: Date): Promise<RefreshClaim | null> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const taken = await tx.canvaConnection.updateMany({
        where: {
          workspaceId,
          userId,
          status: 'connected',
          OR: [{ refreshLeaseUntil: null }, { refreshLeaseUntil: { lt: now } }],
        },
        data: { refreshLeaseUntil: leaseUntil },
      });
      if (taken.count !== 1) return null;
      // The lease is ours, so nothing else can change this row until we commit or release it.
      const row = await tx.canvaConnection.findFirst({
        where: { workspaceId, userId },
        select: { tokenVersion: true, encryptedRefreshToken: true },
      });
      return row ? { tokenVersion: row.tokenVersion, encryptedRefreshToken: row.encryptedRefreshToken } : null;
    });
  }

  async commitRefresh(workspaceId: string, userId: string, expectedVersion: number, tokens: RotatedTokens): Promise<boolean> {
    const result = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.canvaConnection.updateMany({
        where: { workspaceId, userId, tokenVersion: expectedVersion },
        data: {
          encryptedAccessToken: tokens.encryptedAccessToken,
          encryptedRefreshToken: tokens.encryptedRefreshToken,
          accessExpiresAt: tokens.accessExpiresAt,
          tokenVersion: { increment: 1 },
          refreshLeaseUntil: null,
        },
      }),
    );
    return result.count === 1;
  }

  async endRefresh(workspaceId: string, userId: string, outcome: { needsReconnect: boolean }): Promise<void> {
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.canvaConnection.updateMany({
        where: { workspaceId, userId },
        data: {
          refreshLeaseUntil: null,
          ...(outcome.needsReconnect ? { status: 'needs_reconnect' as const } : {}),
        },
      }),
    );
  }

  async remove(workspaceId: string, userId: string): Promise<void> {
    await this.prisma.withTenant(workspaceId, (tx) => tx.canvaConnection.deleteMany({ where: { workspaceId, userId } }));
  }
}
