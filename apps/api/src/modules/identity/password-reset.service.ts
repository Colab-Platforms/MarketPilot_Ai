import { Injectable } from '@nestjs/common';
import { ErrorCode, type ResetPasswordInput } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { EmailOtpService } from './email-otp.service';
import { PasswordService } from './password.service';
import { RefreshSessionService } from './refresh-session.service';

@Injectable()
export class PasswordResetService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly passwords: PasswordService,
    private readonly otp: EmailOtpService,
    private readonly sessions: RefreshSessionService,
  ) {}

  // Silent for an unknown address, so the form cannot be used to find out who has an account.
  async request(email: string): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email } });
    if (user) await this.otp.send(user, 'reset');
  }

  // The emailed code proves the address, so this also verifies it, and lets a Google-only account add a password.
  async reset(input: ResetPasswordInput): Promise<void> {
    const user = await this.prisma.user.findUnique({ where: { email: input.email } });
    if (!user) {
      throw new DomainError(ErrorCode.Validation, 'That code is incorrect or has expired', 400, {
        fields: { code: 'That code is incorrect or has expired' },
      });
    }
    await this.otp.consume(user.id, input.code, 'reset');
    const passwordHash = await this.passwords.hash(input.password);
    await this.prisma.user.update({
      where: { id: user.id },
      data: { passwordHash, emailVerifiedAt: user.emailVerifiedAt ?? new Date() },
    });
    await this.sessions.revokeAllForUser(user.id);
  }
}
