import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { PaymentOrder } from '@prisma/client';
import {
  ErrorCode,
  type CheckoutSession,
  type CreateCheckout,
  type OrderResult,
  type PaidPlanCode,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import type { Env } from '@/config';
import { EmailPort } from '@/infra/email';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import type { AuthPrincipal } from '@/modules/identity';
import { CashfreeGateway } from './cashfree.gateway';
import { invoiceEmail } from './invoice/invoice-email';
import { InvoiceService } from './invoice/invoice.service';
import { newOrderId, workspaceOfOrder } from './order-id';
import { PLANS, TOPUP_PACKS, isPaidPlan } from './plans';
import { quoteWithGst } from './pricing';
import { SubscriptionService } from './subscription.service';

const CAN_PAY: ReadonlySet<string> = new Set(['owner', 'admin']);
// Cashfree needs a phone number; accounts that signed up by email have none.
const PLACEHOLDER_PHONE = '9999999999';
const PLAN_RANK: Record<PaidPlanCode, number> = { starter: 1, growth: 2 };

interface Priced {
  purpose: 'plan' | 'topup';
  planCode: PaidPlanCode | null;
  topupPackCode: string | null;
  credits: number | null;
  basePaise: number;
  note: string;
}

@Injectable()
export class CheckoutService {
  private readonly logger = new Logger(CheckoutService.name);
  private readonly gstPercent: number;
  private readonly webOrigin: string;
  private readonly apiUrl: string;

  constructor(
    private readonly prisma: PrismaService,
    private readonly gateway: CashfreeGateway,
    private readonly subscriptions: SubscriptionService,
    private readonly invoices: InvoiceService,
    private readonly email: EmailPort,
    config: ConfigService<Env, true>,
  ) {
    this.gstPercent = config.get('GST_PERCENT', { infer: true });
    this.webOrigin = config.get('WEB_ORIGIN', { infer: true }).replace(/\/$/, '');
    this.apiUrl = config.get('API_PUBLIC_URL', { infer: true }).replace(/\/$/, '');
  }

  async create(principal: AuthPrincipal, input: CreateCheckout, idempotencyKey: string): Promise<CheckoutSession> {
    if (!CAN_PAY.has(principal.role)) {
      throw new DomainError(ErrorCode.Forbidden, 'Only the owner or an admin can buy a plan or credits', 403);
    }
    if (!this.gateway.enabled) throw new DomainError(ErrorCode.Conflict, 'Payments are not set up yet', 409);
    const { workspaceId } = principal;

    const existing = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.paymentOrder.findUnique({ where: { workspaceId_idempotencyKey: { workspaceId, idempotencyKey } } }),
    );
    if (existing) return this.resume(existing);

    const priced = await this.prisma.withTenant(workspaceId, async (tx) => this.price(tx, workspaceId, input));
    const quote = quoteWithGst(priced.basePaise, this.gstPercent);
    const gatewayOrderId = newOrderId(workspaceId);
    const order = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.paymentOrder.create({
        data: {
          workspaceId,
          userId: principal.userId,
          purpose: priced.purpose,
          planCode: priced.planCode,
          topupPackCode: priced.topupPackCode,
          credits: priced.credits,
          basePaise: quote.basePaise,
          gstPaise: quote.gstPaise,
          totalPaise: quote.totalPaise,
          gatewayOrderId,
          idempotencyKey,
        },
      }),
    );

    const user = await this.prisma.user.findUniqueOrThrow({ where: { id: principal.userId } });
    try {
      const remote = await this.gateway.createOrder({
        orderId: order.gatewayOrderId,
        amountPaise: quote.totalPaise,
        customer: { id: user.id, name: user.name, email: user.email, phone: this.phoneOf(user.phone) },
        returnUrl: `${this.webOrigin}/billing/return?order_id={order_id}`,
        notifyUrl: `${this.apiUrl}/v1/billing/webhook`,
        note: priced.note,
      });
      if (!remote.paymentSessionId) throw new DomainError(ErrorCode.Internal, 'The payment provider sent no checkout session', 502);
      return { orderId: order.gatewayOrderId, paymentSessionId: remote.paymentSessionId, mode: this.gateway.mode, quote };
    } catch (error) {
      await this.prisma.withTenant(workspaceId, (tx) =>
        tx.paymentOrder.updateMany({ where: { id: order.id, status: 'created' }, data: { status: 'failed' } }),
      );
      throw error;
    }
  }

  // The browser came back from checkout, or the webhook fired. Either way the answer comes from Cashfree, never from the caller.
  async confirm(workspaceId: string, gatewayOrderId: string): Promise<OrderResult> {
    const order = await this.prisma.withTenant(workspaceId, (tx) => tx.paymentOrder.findUnique({ where: { gatewayOrderId } }));
    if (!order) throw new DomainError(ErrorCode.NotFound, 'That order does not exist', 404);
    if (order.status !== 'created') return this.result(order);

    const remote = await this.gateway.fetchOrder(gatewayOrderId);
    if (remote.amountPaise !== order.totalPaise) {
      this.logger.error(`Order ${gatewayOrderId} amount mismatch: ours ${order.totalPaise}, gateway ${remote.amountPaise}`);
      throw new DomainError(ErrorCode.Conflict, 'This payment could not be verified. Contact support', 409);
    }
    if (remote.status === 'paid') return this.result(await this.applyPaid(workspaceId, gatewayOrderId));
    if (remote.status === 'closed') {
      const closed = await this.prisma.withTenant(workspaceId, (tx) =>
        tx.paymentOrder.update({ where: { gatewayOrderId }, data: { status: 'failed' } }),
      );
      return this.result(closed);
    }
    return this.result(order);
  }

  async confirmForUser(principal: AuthPrincipal, gatewayOrderId: string): Promise<OrderResult> {
    return this.confirm(principal.workspaceId, gatewayOrderId);
  }

  // Cashfree retries webhooks, and the browser may confirm at the same moment: the workspace lock makes the second one a no-op.
  async handleWebhook(rawBody: Buffer, signature: string | undefined, timestamp: string | undefined): Promise<void> {
    if (!this.gateway.verifyWebhook(rawBody, signature, timestamp)) {
      throw new DomainError(ErrorCode.Unauthenticated, 'Invalid webhook signature', 401);
    }
    const event = JSON.parse(rawBody.toString('utf8')) as { data?: { order?: { order_id?: string } } };
    const orderId = event.data?.order?.order_id;
    const workspaceId = orderId ? workspaceOfOrder(orderId) : null;
    // The account's webhook may carry other projects' orders; those are not ours to answer.
    if (!orderId || !workspaceId) return;
    await this.confirm(workspaceId, orderId).catch((error: unknown) => {
      if (error instanceof DomainError && error.status === 404) return;
      throw error;
    });
  }

  private async applyPaid(workspaceId: string, gatewayOrderId: string): Promise<PaymentOrder> {
    const { userId } = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.paymentOrder.findUniqueOrThrow({ where: { gatewayOrderId }, select: { userId: true } }),
    );
    const payer = await this.prisma.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true, email: true } });

    const { order, invoice } = await this.prisma.withTenant(workspaceId, async (tx) => {
      await this.subscriptions.current(tx, workspaceId);
      const current = await tx.paymentOrder.findUniqueOrThrow({ where: { gatewayOrderId } });
      if (current.status === 'paid') return { order: current, invoice: null };
      let period: { periodStart: Date; periodEnd: Date } | null = null;
      if (current.purpose === 'plan' && current.planCode && isPaidPlan(current.planCode)) {
        period = await this.subscriptions.activatePaidPlan(tx, workspaceId, current.planCode, current.id);
      } else if (current.purpose === 'topup' && current.credits) {
        await this.subscriptions.addTopup(tx, workspaceId, current.credits, current.id);
      }
      const paid = await tx.paymentOrder.update({ where: { id: current.id }, data: { status: 'paid', paidAt: new Date() } });
      return { order: paid, invoice: await this.invoices.issue(tx, { order: paid, buyer: payer, period }) };
    });

    // The money is in and the invoice exists, so a mail failure is only logged.
    if (invoice) {
      const url = `${this.webOrigin}/invoice/${invoice.id}`;
      await this.email
        .send(invoiceEmail({ to: payer.email, name: payer.name, number: invoice.number, url }))
        .catch((error: unknown) => this.logger.warn(`Invoice email failed (${error instanceof Error ? error.message : 'unknown'})`));
    }
    return order;
  }

  private async price(tx: TenantTx, workspaceId: string, input: CreateCheckout): Promise<Priced> {
    const sub = await this.subscriptions.current(tx, workspaceId);
    if (input.purpose === 'topup') {
      if (!PLANS[sub.planCode as keyof typeof PLANS]?.entitlements.canTopUp) {
        throw new DomainError(ErrorCode.Forbidden, 'Top-ups are for paid plans. Upgrade to add credits', 403);
      }
      const pack = TOPUP_PACKS[input.pack];
      return { purpose: 'topup', planCode: null, topupPackCode: pack.code, credits: pack.credits, basePaise: pack.pricePaise, note: `${pack.credits} credits` };
    }
    const plan = PLANS[input.plan];
    const activeRank = isPaidPlan(sub.planCode) && sub.periodEnd > new Date() ? PLAN_RANK[sub.planCode] : 0;
    if (PLAN_RANK[input.plan] < activeRank) {
      throw new DomainError(ErrorCode.Conflict, `Your ${PLANS[sub.planCode as PaidPlanCode].name} plan is active until ${sub.periodEnd.toDateString()}`, 409);
    }
    return { purpose: 'plan', planCode: input.plan, topupPackCode: null, credits: null, basePaise: plan.pricePaise ?? 0, note: `${plan.name} plan, 1 month` };
  }

  // A repeated click with the same key gets the same checkout back instead of a second charge.
  private async resume(order: PaymentOrder): Promise<CheckoutSession> {
    const remote = await this.gateway.fetchOrder(order.gatewayOrderId);
    if (order.status !== 'created' || remote.status !== 'open' || !remote.paymentSessionId) {
      throw new DomainError(ErrorCode.Conflict, 'This checkout is already finished. Start a new one', 409);
    }
    return {
      orderId: order.gatewayOrderId,
      paymentSessionId: remote.paymentSessionId,
      mode: this.gateway.mode,
      quote: quoteWithGst(order.basePaise, this.gstPercent),
    };
  }

  private result(order: PaymentOrder): OrderResult {
    return { orderId: order.gatewayOrderId, status: order.status, purpose: order.purpose };
  }

  private phoneOf(phone: string | null): string {
    const digits = (phone ?? '').replace(/\D/g, '').slice(-10);
    return digits.length === 10 ? digits : PLACEHOLDER_PHONE;
  }
}
