import { Body, Controller, Get, Header, Param, ParseUUIDPipe, Post, Put, Query } from '@nestjs/common';
import {
  ErrorCode,
  leadsQuerySchema,
  startLeadSearchSchema,
  updateLeadStatusSchema,
  type LeadsQuery,
  type LeadsResponse,
  type LeadStatusResponse,
  type StartLeadSearchInput,
  type StartLeadSearchResponse,
  type UpdateLeadStatusInput,
} from '@marketpilot/contracts';
import { DomainError, ZodValidationPipe } from '@/common';
import { CurrentAuth, type AuthPrincipal } from '@/modules/identity';
import { LeadsService } from './leads.service';

// Everyone in the workspace can read leads; starting a search and marking leads takes an editing role.
const EDIT_ROLES = new Set(['owner', 'admin', 'manager']);

function assertCanEdit(principal: AuthPrincipal): void {
  if (!EDIT_ROLES.has(principal.role)) {
    throw new DomainError(ErrorCode.Forbidden, 'Your role cannot change leads', 403);
  }
}

@Controller('leads')
export class LeadsController {
  constructor(private readonly leads: LeadsService) {}

  @Get()
  list(
    @CurrentAuth() principal: AuthPrincipal,
    @Query(new ZodValidationPipe(leadsQuerySchema)) query: LeadsQuery,
  ): Promise<LeadsResponse> {
    return this.leads.list(principal, query);
  }

  @Get('export')
  @Header('Content-Type', 'text/csv; charset=utf-8')
  @Header('Content-Disposition', 'attachment; filename="leads.csv"')
  exportCsv(@CurrentAuth() principal: AuthPrincipal): Promise<string> {
    return this.leads.exportCsv(principal);
  }

  @Post('search')
  startSearch(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(startLeadSearchSchema)) body: StartLeadSearchInput,
  ): Promise<StartLeadSearchResponse> {
    assertCanEdit(principal);
    return this.leads.startSearch(principal, body);
  }

  @Put(':leadId/status')
  markLead(
    @CurrentAuth() principal: AuthPrincipal,
    @Param('leadId', ParseUUIDPipe) leadId: string,
    @Body(new ZodValidationPipe(updateLeadStatusSchema)) body: UpdateLeadStatusInput,
  ): Promise<LeadStatusResponse> {
    assertCanEdit(principal);
    return this.leads.markLead(principal, leadId, body.status);
  }
}
