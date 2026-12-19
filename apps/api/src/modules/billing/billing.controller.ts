import { Body, Controller, Get, Headers, HttpCode, Param, Post, Req, type RawBodyRequest } from '@nestjs/common';
import type { Request } from 'express';
import {
  ErrorCode,
  createCheckoutSchema,
  enterpriseInquirySchema,
  type BillingCatalog,
  type BillingSummary,
  type CheckoutSession,
  type CreateCheckout,
  type CreditEntry,
  type EnterpriseInquiry,
  type OrderResult,
} from '@marketpilot/contracts';
import { ConfigService } from '@nestjs/config';
import type { Env } from '@/config';
import { DomainError, ZodValidationPipe } from '@/common';
import { CurrentAuth, Public, type AuthPrincipal } from '@/modules/identity';
import { CheckoutService } from './checkout.service';
import { CreditService } from './credit.service';
import { EnterpriseService } from './enterprise.service';
import { PLANS, TOPUP_PACKS } from './plans';

@Controller('billing')
export class BillingController {
  constructor(
    private readonly credits: CreditService,
    private readonly checkout: CheckoutService,
    private readonly enterprise: EnterpriseService,
    private readonly config: ConfigService<Env, true>,
  ) {}

  @Public()
  @Get('catalog')
  catalog(): BillingCatalog {
    return {
      plans: Object.values(PLANS),
      topups: Object.values(TOPUP_PACKS),
      gstPercent: this.config.get('GST_PERCENT', { infer: true }),
    };
  }

  @Get('summary')
  summary(@CurrentAuth() principal: AuthPrincipal): Promise<BillingSummary> {
    return this.credits.summary(principal.workspaceId);
  }

  @Get('history')
  history(@CurrentAuth() principal: AuthPrincipal): Promise<CreditEntry[]> {
    return this.credits.history(principal.workspaceId);
  }

  // The Idempotency-Key header makes a double click return the same checkout instead of a second order.
  @Post('checkout')
  startCheckout(
    @CurrentAuth() principal: AuthPrincipal,
    @Body(new ZodValidationPipe(createCheckoutSchema)) body: CreateCheckout,
    @Headers('idempotency-key') key: string | undefined,
  ): Promise<CheckoutSession> {
    if (!key || key.length > 200) {
      throw new DomainError(ErrorCode.Validation, 'An Idempotency-Key header is required', 400);
    }
    return this.checkout.create(principal, body, key);
  }

  // Where the browser lands after paying. Asks Cashfree, so the answer cannot be forged.
  @Get('orders/:orderId')
  order(@CurrentAuth() principal: AuthPrincipal, @Param('orderId') orderId: string): Promise<OrderResult> {
    return this.checkout.confirmForUser(principal, orderId);
  }

  // Called by Cashfree. Authenticated by signature, not by session.
  @Public()
  @Post('webhook')
  @HttpCode(200)
  async webhook(
    @Req() request: RawBodyRequest<Request>,
    @Headers('x-webhook-signature') signature: string | undefined,
    @Headers('x-webhook-timestamp') timestamp: string | undefined,
  ): Promise<{ ok: true }> {
    if (!request.rawBody) throw new DomainError(ErrorCode.Validation, 'Empty webhook body', 400);
    await this.checkout.handleWebhook(request.rawBody, signature, timestamp);
    return { ok: true };
  }

  @Public()
  @Post('enterprise')
  @HttpCode(204)
  async enterpriseInquiry(@Body(new ZodValidationPipe(enterpriseInquirySchema)) body: EnterpriseInquiry): Promise<void> {
    await this.enterprise.submit(body, null);
  }
}
