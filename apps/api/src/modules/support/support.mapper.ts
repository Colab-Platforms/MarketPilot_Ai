import type { SupportMessage, SupportTicket } from '@prisma/client';
import type { SupportThread, SupportTicket as TicketView } from '@marketpilot/contracts';

export function toTicket(row: SupportTicket): TicketView {
  return {
    id: row.id,
    category: row.category,
    subject: row.subject,
    status: row.status,
    replyDueAt: row.replyDueAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

export function toThread(row: SupportTicket & { messages: SupportMessage[] }): SupportThread {
  return {
    ...toTicket(row),
    messages: row.messages.map((m) => ({ id: m.id, author: m.author, body: m.body, createdAt: m.createdAt.toISOString() })),
  };
}
