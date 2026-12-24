import { Injectable, Logger } from '@nestjs/common';
import { ErrorCode } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { EmailPort } from '@/infra/email';
import { PrismaService } from '@/infra/prisma';
import { accountRestoredEmail } from './otp-email';

// Signing in during the recovery period is how an owner takes a deletion back.
@Injectable()
export class AccountRestoreService {
  private readonly logger = new Logger(AccountRestoreService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailPort,
  ) {}

  async restore(user: { email: string; name: string }, workspaceId: string): Promise<void> {
    // Conditional, so it cannot bring back a workspace the purge has already taken.
    const restored = await this.prisma.workspace.updateMany({
      where: { id: workspaceId, isDeleted: true },
      data: { isDeleted: false, deletedAt: null },
    });
    if (restored.count === 0) {
      throw new DomainError(ErrorCode.Forbidden, 'This account has no active workspace', 403);
    }
    this.logger.log('A deleted account was restored by signing in');
    await this.email.send(accountRestoredEmail(user.email, user.name)).catch((error: unknown) => {
      this.logger.warn(`Restore email failed (${error instanceof Error ? error.message : 'unknown'})`);
    });
  }
}
