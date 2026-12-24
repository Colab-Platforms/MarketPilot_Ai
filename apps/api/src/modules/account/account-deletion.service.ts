import { Injectable, Logger } from '@nestjs/common';
import { ACCOUNT_RECOVERY_DAYS, ErrorCode } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { EmailPort } from '@/infra/email';
import { PrismaService } from '@/infra/prisma';
import { EmailOtpService, type AuthPrincipal } from '@/modules/identity';
import { deletionScheduledEmail } from './account-email';

export const RECOVERY_MS = ACCOUNT_RECOVERY_DAYS * 24 * 60 * 60_000;

// Deleting from Settings only marks the workspace and signs everyone out. AccountPurgeService
// removes it once the recovery period has passed.
@Injectable()
export class AccountDeletionService {
  private readonly logger = new Logger(AccountDeletionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly codes: EmailOtpService,
    private readonly email: EmailPort,
  ) {}

  async sendCode(principal: AuthPrincipal): Promise<void> {
    const user = await this.owner(principal);
    await this.codes.send(user, 'delete');
  }

  async delete(principal: AuthPrincipal, code: string, now: Date = new Date()): Promise<void> {
    const user = await this.owner(principal);
    await this.codes.consume(user.id, code, 'delete');
    const { workspaceId } = principal;
    await this.prisma.$transaction([
      this.prisma.workspace.update({ where: { id: workspaceId }, data: { isDeleted: true, deletedAt: now } }),
      this.prisma.authSession.updateMany({ where: { workspaceId, revokedAt: null }, data: { revokedAt: now } }),
    ]);
    this.logger.log('An account was marked for deletion');

    const removedOn = new Date(now.getTime() + RECOVERY_MS);
    await this.email.send(deletionScheduledEmail(user.email, user.name, removedOn)).catch((error: unknown) => {
      this.logger.warn(`Deletion email failed (${error instanceof Error ? error.message : 'unknown'})`);
    });
  }

  private async owner(principal: AuthPrincipal): Promise<{ id: string; email: string; name: string }> {
    if (principal.role !== 'owner') {
      throw new DomainError(ErrorCode.Forbidden, 'Only the owner can delete this account', 403);
    }
    const user = await this.prisma.user.findUnique({ where: { id: principal.userId } });
    if (!user) throw new DomainError(ErrorCode.Unauthenticated, 'Sign in to continue', 401);
    return user;
  }
}
