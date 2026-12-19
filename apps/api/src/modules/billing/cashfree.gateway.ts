import { createHmac, timingSafeEqual } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErrorCode } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import type { Env } from '@/config';

// Pinned: Cashfree changes response shapes between versions.
const API_VERSION = '2025-01-01';
const TIMEOUT_MS = 15_000;
const BASE_URL = { sandbox: 'https://sandbox.cashfree.com/pg', production: 'https://api.cashfree.com/pg' } as const;

export interface GatewayOrderRequest {
  orderId: string;
  amountPaise: number;
  customer: { id: string; name: string; email: string; phone: string };
  returnUrl: string;
  notifyUrl: string;
  note: string;
}

export type GatewayOrderStatus = 'paid' | 'open' | 'closed';

export interface GatewayOrder {
  orderId: string;
  status: GatewayOrderStatus;
  amountPaise: number;
  paymentSessionId: string | null;
}

interface CashfreeOrderBody {
  order_id?: string;
  order_status?: string;
  order_amount?: number;
  payment_session_id?: string;
}

// The only place that knows Cashfree's wire format. Cashfree amounts are rupees with two decimals.
@Injectable()
export class CashfreeGateway {
  private readonly appId: string | undefined;
  private readonly secret: string | undefined;
  readonly mode: 'sandbox' | 'production';

  constructor(config: ConfigService<Env, true>) {
    this.appId = config.get('CASHFREE_APP_ID', { infer: true });
    this.secret = config.get('CASHFREE_SECRET_KEY', { infer: true });
    this.mode = config.get('CASHFREE_ENV', { infer: true });
  }

  get enabled(): boolean {
    return Boolean(this.appId && this.secret);
  }

  async createOrder(request: GatewayOrderRequest): Promise<GatewayOrder> {
    const body = await this.call('POST', '/orders', {
      order_id: request.orderId,
      order_amount: request.amountPaise / 100,
      order_currency: 'INR',
      order_note: request.note,
      customer_details: {
        customer_id: request.customer.id,
        customer_name: request.customer.name,
        customer_email: request.customer.email,
        customer_phone: request.customer.phone,
      },
      order_meta: { return_url: request.returnUrl, notify_url: request.notifyUrl },
      order_tags: { app: 'marketpilot' },
    });
    return this.toOrder(body);
  }

  async fetchOrder(orderId: string): Promise<GatewayOrder> {
    return this.toOrder(await this.call('GET', `/orders/${encodeURIComponent(orderId)}`));
  }

  // Cashfree signs timestamp + raw body with the secret key. The body must be the bytes received, not re-serialised JSON.
  verifyWebhook(rawBody: Buffer, signature: string | undefined, timestamp: string | undefined): boolean {
    if (!this.secret || !signature || !timestamp) return false;
    const expected = createHmac('sha256', this.secret).update(timestamp).update(rawBody).digest();
    const given = Buffer.from(signature, 'base64');
    return given.length === expected.length && timingSafeEqual(given, expected);
  }

  private toOrder(body: CashfreeOrderBody): GatewayOrder {
    if (!body.order_id || typeof body.order_amount !== 'number') {
      throw new DomainError(ErrorCode.Internal, 'The payment provider sent an unexpected answer', 502);
    }
    const status: GatewayOrderStatus = body.order_status === 'PAID' ? 'paid' : body.order_status === 'ACTIVE' ? 'open' : 'closed';
    return {
      orderId: body.order_id,
      status,
      amountPaise: Math.round(body.order_amount * 100),
      paymentSessionId: body.payment_session_id ?? null,
    };
  }

  private async call(method: 'GET' | 'POST', path: string, payload?: unknown): Promise<CashfreeOrderBody> {
    if (!this.appId || !this.secret) {
      throw new DomainError(ErrorCode.Conflict, 'Payments are not set up yet', 409);
    }
    const response = await fetch(`${BASE_URL[this.mode]}${path}`, {
      method,
      headers: {
        'x-client-id': this.appId,
        'x-client-secret': this.secret,
        'x-api-version': API_VERSION,
        'content-type': 'application/json',
      },
      body: payload === undefined ? undefined : JSON.stringify(payload),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    }).catch(() => {
      throw new DomainError(ErrorCode.Internal, 'The payment provider could not be reached. Try again', 502);
    });
    if (!response.ok) {
      throw new DomainError(ErrorCode.Internal, 'The payment provider refused the request', 502, { status: response.status });
    }
    return (await response.json()) as CashfreeOrderBody;
  }
}
