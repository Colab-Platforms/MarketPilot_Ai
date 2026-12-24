import { z } from 'zod';

export const SUPPORT_REPLY_DAYS = 2;

export const supportCategorySchema = z.enum(['question', 'complaint', 'billing', 'technical']);
export const supportStatusSchema = z.enum(['open', 'answered', 'closed']);

const messageBody = z.string().trim().min(1, 'Write your message').max(4000);

export const createTicketSchema = z.object({
  category: supportCategorySchema,
  subject: z.string().trim().min(3, 'Give it a short title').max(120),
  body: messageBody,
});

export const ticketReplySchema = z.object({ body: messageBody });

export const supportTicketSchema = z.object({
  id: z.string(),
  category: supportCategorySchema,
  subject: z.string(),
  status: supportStatusSchema,
  replyDueAt: z.string().nullable(),
  createdAt: z.string(),
  updatedAt: z.string(),
});

export const supportMessageSchema = z.object({
  id: z.string(),
  author: z.enum(['customer', 'staff']),
  body: z.string(),
  createdAt: z.string(),
});

export const supportThreadSchema = supportTicketSchema.extend({ messages: z.array(supportMessageSchema) });

export const staffTicketSchema = supportTicketSchema.extend({ customerName: z.string(), customerEmail: z.string() });
export const staffThreadSchema = staffTicketSchema.extend({ messages: z.array(supportMessageSchema) });

export const supportAccessSchema = z.object({ staff: z.boolean() });

export type SupportCategory = z.infer<typeof supportCategorySchema>;
export type SupportStatus = z.infer<typeof supportStatusSchema>;
export type CreateTicketInput = z.infer<typeof createTicketSchema>;
export type TicketReplyInput = z.infer<typeof ticketReplySchema>;
export type SupportTicket = z.infer<typeof supportTicketSchema>;
export type SupportThread = z.infer<typeof supportThreadSchema>;
export type StaffTicket = z.infer<typeof staffTicketSchema>;
export type StaffThread = z.infer<typeof staffThreadSchema>;
