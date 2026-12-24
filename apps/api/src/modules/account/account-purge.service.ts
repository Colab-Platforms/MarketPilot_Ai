import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { EmailPort } from '@/infra/email';
import { PrismaService } from '@/infra/prisma';
import { RECOVERY_MS } from './account-deletion.service';
import { accountDeletedEmail } from './account-email';
import { MediaPurgeService } from './media-purge.service';

const TICK_MS = 60 * 60_000;
const DELETE_TIMEOUT_MS = 60_000;

// Removes accounts whose recovery period has ended: the workspace, everything in it and the people
// who belong to no other one. Payment orders and the credit ledger stay: tax and accounting law
// requires them, and they hold only ids.
@Injectable()
export class AccountPurgeService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(AccountPurgeService.name);
  private timer: NodeJS.Timeout | null = null;
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailPort,
    private readonly media: MediaPurgeService,
  ) {}

  onApplicationBootstrap(): void {
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    this.timer.unref();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(now: Date = new Date()): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      const cutoff = new Date(now.getTime() - RECOVERY_MS);
      const due = await this.prisma.workspace.findMany({
        where: { isDeleted: true, deletedAt: { lte: cutoff } },
        orderBy: { deletedAt: 'asc' },
        take: 20,
        select: { id: true },
      });
      for (const { id } of due) {
        await this.purge(id, cutoff).catch((error: unknown) => this.warn('Account purge', error));
      }
    } catch (error) {
      this.warn('Account purge scan', error);
    } finally {
      this.busy = false;
    }
  }

  async purge(workspaceId: string, cutoff: Date): Promise<void> {
    const people = await this.erase(workspaceId, cutoff);
    if (!people) return;
    this.logger.log('A deleted account was removed for good');

    // Neither of these may undo the removal. Files that fail to go now are retried by the scanner.
    await this.media.purge(workspaceId).catch((error: unknown) => this.warn('Media purge', error));
    for (const person of people) {
      await this.email.send(accountDeletedEmail(person.email, person.name)).catch((error: unknown) => this.warn('Deletion email', error));
    }
  }

  // One transaction, so a failure leaves the account as it was. Runs as the connection role because
  // users are not tenant rows; the workspace is still bound for the tables that enforce it.
  private erase(workspaceId: string, cutoff: Date) {
    return this.prisma.$transaction(
      async (tx) => {
        await tx.$queryRaw`SELECT set_config('app.workspace_id', ${workspaceId}, true)`;
        // Locks the row and confirms it is still due: the owner may have signed in since the scan.
        const locked = await tx.workspace.updateMany({
          where: { id: workspaceId, isDeleted: true, deletedAt: { lte: cutoff } },
          data: { isDeleted: true },
        });
        if (locked.count === 0) return null;

        const members = await tx.membership.findMany({
          where: { workspaceId },
          select: { user: { select: { id: true, email: true, name: true } } },
        });
        const people = members.map((m) => m.user);
        await tx.accountDeletion.create({ data: { workspaceId } });
        // These three do not hang off the workspace by a foreign key.
        await tx.outboxEvent.deleteMany({ where: { workspaceId } });
        await tx.subscription.deleteMany({ where: { workspaceId } });
        await tx.enterpriseInquiry.deleteMany({
          where: { OR: [{ workspaceId }, { email: { in: people.map((p) => p.email), mode: 'insensitive' } }] },
        });
        await tx.workspace.delete({ where: { id: workspaceId } });
        await tx.user.deleteMany({ where: { id: { in: people.map((p) => p.id) }, memberships: { none: {} } } });
        return people;
      },
      { maxWait: 10_000, timeout: DELETE_TIMEOUT_MS },
    );
  }

  private warn(what: string, error: unknown): void {
    this.logger.warn(`${what} failed (${error instanceof Error ? error.message : 'unknown'})`);
  }
}
