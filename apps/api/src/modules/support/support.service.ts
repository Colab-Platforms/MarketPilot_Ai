import { Injectable } from '@nestjs/common';
import {
  ErrorCode,
  SUPPORT_REPLY_DAYS,
  type CreateTicketInput,
  type SupportThread,
  type SupportTicket,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import type { AuthPrincipal } from '@/modules/identity';
import { SupportNotifier } from './support-notifier';
import { toThread, toTicket } from './support.mapper';

export const MAX_TICKETS_PER_DAY = 10;
export const MAX_REPLIES_PER_HOUR = 20;

export const replyDue = (from: Date) => new Date(from.getTime() + SUPPORT_REPLY_DAYS * 86_400_000);

// The customer's side. A person sees only the requests they raised themselves.
@Injectable()
export class SupportService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly notifier: SupportNotifier,
  ) {}

  async list({ workspaceId, userId }: AuthPrincipal): Promise<SupportTicket[]> {
    const rows = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.supportTicket.findMany({ where: { workspaceId, userId }, orderBy: { updatedAt: 'desc' }, take: 100 }),
    );
    return rows.map(toTicket);
  }

  thread(principal: AuthPrincipal, id: string): Promise<SupportThread> {
    return this.prisma.withTenant(principal.workspaceId, async (tx) => toThread(await this.find(tx, principal, id)));
  }

  async create(principal: AuthPrincipal, input: CreateTicketInput): Promise<SupportThread> {
    const { workspaceId, userId } = principal;
    const now = new Date();
    const ticket = await this.prisma.withTenant(workspaceId, async (tx) => {
      const today = await tx.supportTicket.count({
        where: { workspaceId, userId, createdAt: { gt: new Date(now.getTime() - 86_400_000) } },
      });
      if (today >= MAX_TICKETS_PER_DAY) throw tooMany();
      return tx.supportTicket.create({
        data: {
          workspaceId,
          userId,
          category: input.category,
          subject: input.subject,
          replyDueAt: replyDue(now),
          messages: { create: { workspaceId, author: 'customer', body: input.body } },
        },
        include: { messages: true },
      });
    });
    await this.notifier.staffTicketWaiting(ticket);
    return toThread(ticket);
  }

  // Writing on an answered or closed request reopens it.
  async reply(principal: AuthPrincipal, id: string, body: string): Promise<SupportThread> {
    const { workspaceId, userId } = principal;
    const now = new Date();
    const { ticket, wasWaiting } = await this.prisma.withTenant(workspaceId, async (tx) => {
      const found = await this.find(tx, principal, id);
      const recent = await tx.supportMessage.count({
        where: {
          workspaceId,
          author: 'customer',
          ticket: { userId },
          createdAt: { gt: new Date(now.getTime() - 3_600_000) },
        },
      });
      if (recent >= MAX_REPLIES_PER_HOUR) throw tooMany();
      await tx.supportMessage.create({ data: { workspaceId, ticketId: id, author: 'customer', body } });
      await tx.supportTicket.update({
        where: { id },
        // A follow-up on a waiting request must not push its due date back.
        data: { status: 'open', replyDueAt: found.status === 'open' ? found.replyDueAt : replyDue(now) },
      });
      return { ticket: await this.find(tx, principal, id), wasWaiting: found.status === 'open' };
    });
    if (!wasWaiting) await this.notifier.staffTicketWaiting(ticket);
    return toThread(ticket);
  }

  async close(principal: AuthPrincipal, id: string): Promise<SupportThread> {
    return this.prisma.withTenant(principal.workspaceId, async (tx) => {
      await this.find(tx, principal, id);
      await tx.supportTicket.update({ where: { id }, data: { status: 'closed', replyDueAt: null } });
      return toThread(await this.find(tx, principal, id));
    });
  }

  private async find(tx: TenantTx, { workspaceId, userId }: AuthPrincipal, id: string) {
    const ticket = await tx.supportTicket.findFirst({
      where: { id, workspaceId, userId },
      include: { messages: { orderBy: { createdAt: 'asc' } } },
    });
    if (!ticket) throw new DomainError(ErrorCode.NotFound, 'That request was not found', 404);
    return ticket;
  }
}

const tooMany = () =>
  new DomainError(ErrorCode.RateLimited, 'You have sent a lot of messages. Try again later.', 429);
