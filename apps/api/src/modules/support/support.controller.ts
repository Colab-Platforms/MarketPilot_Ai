import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import {
  createTicketSchema,
  ticketReplySchema,
  type CreateTicketInput,
  type SupportThread,
  type SupportTicket,
  type TicketReplyInput,
} from '@marketpilot/contracts';
import { ZodValidationPipe } from '@/common';
import { CurrentAuth, type AuthPrincipal } from '@/modules/identity';
import { SupportService } from './support.service';

@Controller('support/tickets')
export class SupportController {
  constructor(private readonly support: SupportService) {}

  @Get()
  list(@CurrentAuth() principal: AuthPrincipal): Promise<SupportTicket[]> {
    return this.support.list(principal);
  }

  @Post()
  create(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(createTicketSchema)) body: CreateTicketInput,
  ): Promise<SupportThread> {
    return this.support.create(principal, body);
  }

  @Get(':id')
  thread(@CurrentAuth() principal: AuthPrincipal, @Param('id', ParseUUIDPipe) id: string): Promise<SupportThread> {
    return this.support.thread(principal, id);
  }

  @Post(':id/messages')
  reply(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ticketReplySchema)) body: TicketReplyInput,
  ): Promise<SupportThread> {
    return this.support.reply(principal, id, body.body);
  }

  @HttpCode(200)
  @Post(':id/close')
  close(@CurrentAuth() principal: AuthPrincipal, @Param('id', ParseUUIDPipe) id: string): Promise<SupportThread> {
    return this.support.close(principal, id);
  }
}
