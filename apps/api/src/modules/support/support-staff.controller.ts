import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, Query } from '@nestjs/common';
import {
  supportStatusSchema,
  ticketReplySchema,
  type StaffThread,
  type StaffTicket,
  type SupportStatus,
  type TicketReplyInput,
} from '@marketpilot/contracts';
import { ZodValidationPipe } from '@/common';
import { CurrentAuth, type AuthPrincipal } from '@/modules/identity';
import { SupportStaffService } from './support-staff.service';

@Controller('support/staff')
export class SupportStaffController {
  constructor(private readonly staff: SupportStaffService) {}

  @Get('access')
  async access(@CurrentAuth() principal: AuthPrincipal): Promise<{ staff: boolean }> {
    return { staff: await this.staff.isStaff(principal.userId) };
  }

  @Get('tickets')
  list(
    @CurrentAuth() principal: AuthPrincipal,
    @Query('status', new ZodValidationPipe(supportStatusSchema)) status: SupportStatus,
  ): Promise<StaffTicket[]> {
    return this.staff.list(principal.userId, status);
  }

  @Get('tickets/:id')
  thread(@CurrentAuth() principal: AuthPrincipal, @Param('id', ParseUUIDPipe) id: string): Promise<StaffThread> {
    return this.staff.thread(principal.userId, id);
  }

  @Post('tickets/:id/messages')
  reply(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('id', ParseUUIDPipe) id: string,
    @Body(new ZodValidationPipe(ticketReplySchema)) body: TicketReplyInput,
  ): Promise<StaffThread> {
    return this.staff.reply(principal.userId, id, body.body);
  }

  @HttpCode(200)
  @Post('tickets/:id/close')
  close(@CurrentAuth() principal: AuthPrincipal, @Param('id', ParseUUIDPipe) id: string): Promise<StaffThread> {
    return this.staff.close(principal.userId, id);
  }
}
