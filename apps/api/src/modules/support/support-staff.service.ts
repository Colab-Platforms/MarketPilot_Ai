import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErrorCode, type StaffThread, type StaffTicket, type SupportStatus } from '@marketpilot/contracts';
import type { SupportMessage, SupportTicket } from '@prisma/client';
import { DomainError } from '@/common';
import type { Env } from '@/config';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import { SupportNotifier } from './support-notifier';
import { toThread, toTicket } from './support.mapper';

// Our side of the help desk. Staff are the verified accounts named in SUPPORT_ADMIN_EMAILS.
@Injectable()
export class SupportStaffService {
  private readonly staff: string[];
  private readonly emailsProven: boolean;

  constructor(
    private readonly prisma: PrismaService,
    private readonly notifier: SupportNotifier,
    config: ConfigService<Env, true>,
  ) {
    this.staff = config.get('SUPPORT_ADMIN_EMAILS', { infer: true });
    // With verification off in production, anyone could register a listed address and be trusted.
    this.emailsProven =
      config.get('NODE_ENV', { infer: true }) !== 'production' || config.get('EMAIL_VERIFICATION_REQUIRED', { infer: true });
  }

  async isStaff(userId: string): Promise<boolean> {
    if (!this.emailsProven || this.staff.length === 0) return false;
    const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { email: true, emailVerifiedAt: true } });
    return Boolean(user?.emailVerifiedAt) && this.staff.includes((user?.email ?? '').toLowerCase());
  }

  async list(userId: string, status: SupportStatus): Promise<StaffTicket[]> {
    await this.assertStaff(userId);
    const rows = await this.prisma.withSupportStaff((tx) =>
      tx.supportTicket.findMany({
        where: { status },
        // Waiting requests are answered oldest due first; the rest read newest first.
        orderBy: status === 'open' ? { replyDueAt: 'asc' } : { updatedAt: 'desc' },
        take: 100,
      }),
    );
    const customers = await this.customers(rows.map((row) => row.userId));
    return rows.map((row) => ({ ...toTicket(row), ...customerOf(customers, row.userId) }));
  }

  async thread(userId: string, id: string): Promise<StaffThread> {
    await this.assertStaff(userId);
    return this.withCustomer(await this.prisma.withSupportStaff((tx) => this.find(tx, id)));
  }

  async reply(userId: string, id: string, body: string): Promise<StaffThread> {
    await this.assertStaff(userId);
    const ticket = await this.prisma.withSupportStaff(async (tx) => {
      const found = await this.find(tx, id);
      await tx.supportMessage.create({ data: { workspaceId: found.workspaceId, ticketId: id, author: 'staff', body } });
      await tx.supportTicket.update({ where: { id }, data: { status: 'answered', replyDueAt: null } });
      return this.find(tx, id);
    });
    const thread = await this.withCustomer(ticket);
    if (thread.customerEmail) await this.notifier.customerReplied(thread.customerEmail, ticket);
    return thread;
  }

  async close(userId: string, id: string): Promise<StaffThread> {
    await this.assertStaff(userId);
    const ticket = await this.prisma.withSupportStaff(async (tx) => {
      await this.find(tx, id);
      await tx.supportTicket.update({ where: { id }, data: { status: 'closed', replyDueAt: null } });
      return this.find(tx, id);
    });
    return this.withCustomer(ticket);
  }

  // Answers "not found" so the inbox does not reveal itself to other accounts.
  private async assertStaff(userId: string): Promise<void> {
    if (!(await this.isStaff(userId))) throw notFound();
  }

  private async find(tx: TenantTx, id: string) {
    const ticket = await tx.supportTicket.findUnique({ where: { id }, include: { messages: { orderBy: { createdAt: 'asc' } } } });
    if (!ticket) throw notFound();
    return ticket;
  }

  private async customers(ids: string[]) {
    const users = await this.prisma.user.findMany({ where: { id: { in: ids } }, select: { id: true, name: true, email: true } });
    return new Map(users.map((user) => [user.id, user]));
  }

  private async withCustomer(ticket: SupportTicket & { messages: SupportMessage[] }): Promise<StaffThread> {
    return { ...toThread(ticket), ...customerOf(await this.customers([ticket.userId]), ticket.userId) };
  }
}

const notFound = () => new DomainError(ErrorCode.NotFound, 'Not found', 404);

function customerOf(users: Map<string, { name: string; email: string }>, id: string) {
  const user = users.get(id);
  return { customerName: user?.name ?? '', customerEmail: user?.email ?? '' };
}
