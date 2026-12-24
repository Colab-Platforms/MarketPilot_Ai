import { Injectable, Logger, type OnApplicationBootstrap, type OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma } from '@prisma/client';
import type { Env } from '@/config';
import { EmailPort } from '@/infra/email';
import { PrismaService } from '@/infra/prisma';
import { isPaidPlan, planOf } from './plans';
import { renewalEmail } from './renewal-email';

const TICK_MS = 60 * 60_000;
const DAY_MS = 24 * 60 * 60_000;
// Smallest first: a plan first seen on its last day gets the one-day reminder only.
export const REMINDER_DAYS = [1, 3] as const;

// Emails the owner before a paid period ends, because nothing renews by itself. Off unless
// RENEWAL_REMINDERS_ENABLED=true, because it writes to real customers.
@Injectable()
export class RenewalReminderScanner implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(RenewalReminderScanner.name);
  private readonly enabled: boolean;
  private readonly billingUrl: string;
  private timer: NodeJS.Timeout | null = null;
  private busy = false;

  constructor(
    private readonly prisma: PrismaService,
    private readonly email: EmailPort,
    config: ConfigService<Env, true>,
  ) {
    this.enabled = config.get('RENEWAL_REMINDERS_ENABLED', { infer: true });
    this.billingUrl = `${config.get('WEB_ORIGIN', { infer: true })}/settings#billing`;
  }

  onApplicationBootstrap(): void {
    if (!this.enabled) return;
    this.timer = setInterval(() => void this.tick(), TICK_MS);
    this.timer.unref();
    void this.tick();
  }

  onModuleDestroy(): void {
    if (this.timer) clearInterval(this.timer);
  }

  async tick(now: Date = new Date()): Promise<void> {
    if (this.busy) return;
    this.busy = true;
    try {
      // The connection role bypasses RLS for this scan across workspaces; writes use withTenant.
      const ending = await this.prisma.subscription.findMany({
        where: { periodEnd: { gt: now, lte: new Date(now.getTime() + Math.max(...REMINDER_DAYS) * DAY_MS) } },
      });
      for (const sub of ending.filter((s) => isPaidPlan(s.planCode))) {
        await this.remind(sub, now).catch((error: unknown) => {
          this.logger.warn(`Renewal reminder failed (${error instanceof Error ? error.message : 'unknown'})`);
        });
      }
    } finally {
      this.busy = false;
    }
  }

  private async remind(sub: { workspaceId: string; planCode: string; periodEnd: Date }, now: Date): Promise<void> {
    const { workspaceId, planCode, periodEnd } = sub;
    const daysBefore = REMINDER_DAYS.find((days) => periodEnd.getTime() - now.getTime() <= days * DAY_MS);
    if (!daysBefore) return;
    const owner = await this.prisma.membership.findFirst({
      where: { workspaceId, role: 'owner', workspace: { isDeleted: false } },
      select: { user: { select: { email: true, name: true, locale: true } } },
    });
    if (!owner) return;

    const id = await this.claim(workspaceId, periodEnd, daysBefore);
    if (!id) return;
    try {
      await this.email.send(
        renewalEmail({
          to: owner.user.email,
          name: owner.user.name,
          locale: owner.user.locale,
          planName: planOf(planCode).name,
          endsOn: periodEnd,
          billingUrl: this.billingUrl,
        }),
      );
    } catch (error) {
      // Given back so the next tick tries again.
      await this.prisma.withTenant(workspaceId, (tx) => tx.renewalReminder.delete({ where: { id } }));
      throw error;
    }
  }

  // The unique key decides which server sends when several scan at once.
  private async claim(workspaceId: string, periodEnd: Date, daysBefore: number): Promise<string | null> {
    try {
      const row = await this.prisma.withTenant(workspaceId, (tx) =>
        tx.renewalReminder.create({ data: { workspaceId, periodEnd, daysBefore } }),
      );
      return row.id;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === 'P2002') return null;
      throw error;
    }
  }
}
