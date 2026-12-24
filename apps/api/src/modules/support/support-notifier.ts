import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { SUPPORT_REPLY_DAYS } from '@marketpilot/contracts';
import type { Env } from '@/config';
import { EmailPort } from '@/infra/email';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

// Emails carry a link, not the conversation. A failed email never fails the ticket: it is saved first.
@Injectable()
export class SupportNotifier {
  private readonly logger = new Logger(SupportNotifier.name);
  private readonly supportEmail?: string;
  private readonly webOrigin: string;

  constructor(
    private readonly email: EmailPort,
    config: ConfigService<Env, true>,
  ) {
    this.supportEmail = config.get('SUPPORT_EMAIL', { infer: true });
    this.webOrigin = config.get('WEB_ORIGIN', { infer: true });
  }

  async staffTicketWaiting(ticket: { id: string; subject: string }): Promise<void> {
    if (!this.supportEmail) return;
    await this.send(this.supportEmail, `Help desk: ${ticket.subject}`, [
      `A customer is waiting for a reply. Answer within ${SUPPORT_REPLY_DAYS} days.`,
      `${this.webOrigin}/admin/support?ticket=${ticket.id}`,
    ]);
  }

  async customerReplied(to: string, ticket: { id: string; subject: string }): Promise<void> {
    await this.send(to, `We replied: ${ticket.subject}`, [
      'MarketPilot support has answered your request.',
      `${this.webOrigin}/help-desk/${ticket.id}`,
    ]);
  }

  private async send(to: string, subject: string, lines: string[]): Promise<void> {
    const html = lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
    try {
      await this.email.send({ to, subject: subject.replace(/\s+/g, ' '), text: lines.join('\n\n'), html });
    } catch (error) {
      this.logger.warn(`Support email not sent (${error instanceof Error ? error.message : 'unknown'})`);
    }
  }
}
