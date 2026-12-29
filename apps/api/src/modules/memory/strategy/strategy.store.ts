import { Injectable } from '@nestjs/common';
import { Prisma, type BrandStrategy as StrategyRow } from '@prisma/client';
import { LIVE_BRAND } from '@/common';
import { PrismaService, type TenantTx } from '@/infra/prisma';

export type { BrandStrategy as StrategyRow } from '@prisma/client';

const OPEN = ['generating', 'failed', 'draft'] as const;

export interface NewStrategy {
  brandId: string;
  userId: string;
  idempotencyKey: string;
  intake: Prisma.InputJsonValue;
}

export interface BuiltStrategy {
  document: Prisma.InputJsonValue;
  estimatedCredits: number;
  model: string;
  promptVersion: string;
  costUsd: number | null;
}

// The only reader and writer of brand_strategy (CLAUDE.md rule 2). Generation tasks read the
// approved version through the context readers instead.
@Injectable()
export class StrategyStore {
  constructor(private readonly prisma: PrismaService) {}

  async current(workspaceId: string, brandId: string): Promise<{ approved: StrategyRow | null; open: StrategyRow | null }> {
    const rows = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.brandStrategy.findMany({ where: { brandId, status: { in: ['approved', ...OPEN] } } }),
    );
    return {
      approved: rows.find((row) => row.status === 'approved') ?? null,
      open: rows.find((row) => row.status !== 'approved') ?? null,
    };
  }

  find(workspaceId: string, id: string): Promise<StrategyRow | null> {
    return this.prisma.withTenant(workspaceId, (tx) => tx.brandStrategy.findUnique({ where: { id } }));
  }

  findByKey(workspaceId: string, idempotencyKey: string): Promise<StrategyRow | null> {
    return this.prisma.withTenant(workspaceId, (tx) =>
      tx.brandStrategy.findUnique({ where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey } } }),
    );
  }

  // Builds asked for in a period, including ones still running. Copies made for editing and builds
  // that failed are not counted.
  builtSince(workspaceId: string, brandId: string, since: Date): Promise<number> {
    return this.prisma.withTenant(workspaceId, (tx) =>
      tx.brandStrategy.count({
        where: { brandId, createdAt: { gte: since }, status: { not: 'failed' }, NOT: { idempotencyKey: { startsWith: 'revise:' } } },
      }),
    );
  }

  // A new version waiting to be written. Whatever was open is put aside.
  startBuild(workspaceId: string, input: NewStrategy): Promise<StrategyRow> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      await supersedeOpen(tx, input.brandId);
      return tx.brandStrategy.create({
        data: {
          workspaceId,
          brandId: input.brandId,
          version: await nextVersion(tx, input.brandId),
          intake: input.intake,
          idempotencyKey: input.idempotencyKey,
          createdByUserId: input.userId,
        },
      });
    });
  }

  // An editable copy of the approved version. The approved one stays in force until the copy is approved.
  copyApproved(workspaceId: string, approved: StrategyRow, userId: string): Promise<StrategyRow> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      await supersedeOpen(tx, approved.brandId);
      const version = await nextVersion(tx, approved.brandId);
      return tx.brandStrategy.create({
        data: {
          workspaceId,
          brandId: approved.brandId,
          version,
          status: 'draft',
          intake: approved.intake as Prisma.InputJsonValue,
          document: approved.document as Prisma.InputJsonValue,
          estimatedCredits: approved.estimatedCredits,
          idempotencyKey: `revise:${approved.id}:${version}`,
          createdByUserId: userId,
        },
      });
    });
  }

  // False when the screen that made the change was stale.
  async saveDraft(workspaceId: string, id: string, revision: number, document: Prisma.InputJsonValue, estimatedCredits: number): Promise<boolean> {
    const { count } = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.brandStrategy.updateMany({
        where: { id, status: 'draft', revision },
        data: { document, estimatedCredits, revision: { increment: 1 } },
      }),
    );
    return count === 1;
  }

  approve(workspaceId: string, id: string, revision: number, userId: string): Promise<boolean> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const draft = await tx.brandStrategy.findFirst({ where: { id, status: 'draft', revision } });
      if (!draft) return false;
      await tx.brandStrategy.updateMany({ where: { brandId: draft.brandId, status: 'approved' }, data: { status: 'superseded' } });
      await tx.brandStrategy.update({ where: { id }, data: { status: 'approved', approvedByUserId: userId, approvedAt: new Date() } });
      return true;
    });
  }

  // Finding work crosses workspaces, so this reads with the connection role; the claim itself is tenant-scoped.
  async claim(maxAttempts: number, leaseMs: number): Promise<StrategyRow | null> {
    const now = new Date();
    const due = await this.prisma.brandStrategy.findFirst({
      where: {
        status: 'generating',
        attempts: { lt: maxAttempts },
        brand: LIVE_BRAND,
        OR: [{ leaseUntil: null }, { leaseUntil: { lt: now } }],
      },
      orderBy: { createdAt: 'asc' },
    });
    if (!due) return null;
    const leaseUntil = new Date(now.getTime() + leaseMs);
    const { count } = await this.prisma.withTenant(due.workspaceId, (tx) =>
      tx.brandStrategy.updateMany({
        where: { id: due.id, status: 'generating', attempts: due.attempts },
        data: { leaseUntil, attempts: { increment: 1 } },
      }),
    );
    if (count === 0) return this.claim(maxAttempts, leaseMs);
    return { ...due, leaseUntil, attempts: due.attempts + 1 };
  }

  // Holders that died on the last attempt would otherwise look busy forever.
  async failAbandoned(maxAttempts: number, message: string): Promise<void> {
    await this.prisma.brandStrategy.updateMany({
      where: { status: 'generating', attempts: { gte: maxAttempts }, leaseUntil: { lt: new Date() } },
      data: { status: 'failed', message, leaseUntil: null },
    });
  }

  async complete(row: StrategyRow, built: BuiltStrategy): Promise<void> {
    await this.prisma.withTenant(row.workspaceId, (tx) =>
      tx.brandStrategy.updateMany({
        where: { id: row.id, status: 'generating' },
        data: { ...built, status: 'draft', message: null, leaseUntil: null },
      }),
    );
  }

  async fail(row: StrategyRow, message: string): Promise<void> {
    await this.prisma.withTenant(row.workspaceId, (tx) =>
      tx.brandStrategy.updateMany({ where: { id: row.id, status: 'generating' }, data: { status: 'failed', message, leaseUntil: null } }),
    );
  }
}

async function supersedeOpen(tx: TenantTx, brandId: string): Promise<void> {
  await tx.brandStrategy.updateMany({
    where: { brandId, status: { in: [...OPEN] } },
    data: { status: 'superseded', leaseUntil: null },
  });
}

async function nextVersion(tx: TenantTx, brandId: string): Promise<number> {
  const { _max } = await tx.brandStrategy.aggregate({ where: { brandId }, _max: { version: true } });
  return (_max.version ?? 0) + 1;
}
