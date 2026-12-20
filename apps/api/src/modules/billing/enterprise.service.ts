import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErrorCode, type EnterpriseInquiry } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import type { Env } from '@/config';
import { EmailPort } from '@/infra/email';
import { PrismaService } from '@/infra/prisma';

const HOUR_MS = 60 * 60_000;
const MAX_PER_EMAIL_PER_HOUR = 3;

const escapeHtml = (v: string): string =>
  v.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

// The enterprise plan has no checkout: the form lands here, is stored, and sales is emailed.
@Injectable()
export class EnterpriseService {
  private readonly logger = new Logger(EnterpriseService.name);
  private readonly salesEmail: string | undefined;

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailPort,
    config: ConfigService<Env, true>,
  ) {
    this.salesEmail = config.get('SALES_EMAIL', { infer: true });
  }

  async submit(input: EnterpriseInquiry, workspaceId: string | null): Promise<void> {
    const recent = await this.prisma.enterpriseInquiry.count({
      where: { email: input.email, createdAt: { gt: new Date(Date.now() - HOUR_MS) } },
    });
    if (recent >= MAX_PER_EMAIL_PER_HOUR) {
      throw new DomainError(ErrorCode.RateLimited, 'We already have your request. We will be in touch soon', 429);
    }
    await this.prisma.enterpriseInquiry.create({ data: { ...input, workspaceId } });
    if (!this.salesEmail) {
      this.logger.warn('SALES_EMAIL is not set: the inquiry was saved but nobody was emailed');
      return;
    }
    const lines = [
      ['Name', input.name], ['Email', input.email], ['Phone', input.phone], ['Company', input.company],
      ['Team size', input.teamSize ?? '-'], ['Message', input.message ?? '-'],
    ] as const;
    await this.email
      .send({
        to: this.salesEmail,
        subject: `Enterprise inquiry: ${input.company}`,
        text: lines.map(([k, v]) => `${k}: ${v}`).join('\n'),
        html: lines.map(([k, v]) => `<p><b>${k}:</b> ${escapeHtml(v)}</p>`).join(''),
      })
      .catch((error: unknown) => {
        this.logger.warn(`Inquiry saved but the sales email failed (${error instanceof Error ? error.message : 'unknown'})`);
      });
  }
}
