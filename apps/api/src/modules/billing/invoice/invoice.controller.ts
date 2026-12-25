import { Body, Controller, Get, Param, ParseUUIDPipe, Put } from '@nestjs/common';
import {
  ErrorCode,
  billingDetailsSchema,
  type BillingDetails,
  type Invoice,
  type InvoiceSummary,
} from '@marketpilot/contracts';
import { DomainError, ZodValidationPipe } from '@/common';
import { CurrentAuth, type AuthPrincipal } from '@/modules/identity';
import { InvoiceService } from './invoice.service';

const CAN_SEE: ReadonlySet<string> = new Set(['owner', 'admin']);

@Controller('billing')
export class InvoiceController {
  constructor(private readonly invoices: InvoiceService) {}

  @Get('invoices')
  list(@CurrentAuth() principal: AuthPrincipal): Promise<InvoiceSummary[]> {
    return this.invoices.list(this.payer(principal));
  }

  @Get('invoices/:id')
  get(@CurrentAuth() principal: AuthPrincipal, @Param('id', ParseUUIDPipe) id: string): Promise<Invoice> {
    return this.invoices.get(this.payer(principal), id);
  }

  // Wrapped, so "nothing saved yet" is still a JSON body.
  @Get('details')
  async details(@CurrentAuth() principal: AuthPrincipal): Promise<{ details: BillingDetails | null }> {
    return { details: await this.invoices.details(this.payer(principal)) };
  }

  @Put('details')
  save(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(billingDetailsSchema)) body: BillingDetails,
  ): Promise<BillingDetails> {
    return this.invoices.saveDetails(this.payer(principal), body);
  }

  private payer(principal: AuthPrincipal): string {
    if (!CAN_SEE.has(principal.role)) {
      throw new DomainError(ErrorCode.Forbidden, 'Only the owner or an admin can see invoices', 403);
    }
    return principal.workspaceId;
  }
}
