import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Prisma, type Invoice as InvoiceRow, type PaymentOrder } from '@prisma/client';
import {
  ErrorCode,
  GST_STATES,
  type BillingDetails,
  type GstStateCode,
  type Invoice,
  type InvoiceParty,
  type InvoiceSummary,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import type { Env } from '@/config';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import { PLANS, isPaidPlan } from '../plans';
import { splitGst } from './gst';
import { financialYearOf, formatInvoiceNumber } from './invoice-number';
import { SELLER } from './seller';

export interface IssueInput {
  order: PaymentOrder;
  buyer: { name: string; email: string };
  period: { periodStart: Date; periodEnd: Date } | null;
}

@Injectable()
export class InvoiceService {
  private readonly isTest: boolean;
  private readonly supportEmail: string;

  constructor(
    private readonly prisma: PrismaService,
    config: ConfigService<Env, true>,
  ) {
    this.isTest = config.get('CASHFREE_ENV', { infer: true }) !== 'production';
    this.supportEmail = config.get('SUPPORT_EMAIL', { infer: true }) ?? '';
  }

  // Runs inside the transaction that marks the order paid: a payment never ends up without its invoice,
  // and a rollback gives the number back.
  async issue(tx: TenantTx, input: IssueInput, now = new Date()): Promise<InvoiceRow> {
    const { order, period } = input;
    const { workspaceId } = order;
    const details = await tx.billingDetails.findUnique({ where: { workspaceId } });
    // Without an address on record, GST law places the supply where the seller is.
    const placeOfSupply = details?.stateCode ?? SELLER.stateCode;
    const buyer: InvoiceParty = {
      name: details?.legalName ?? input.buyer.name,
      gstin: details?.gstin ?? '',
      email: input.buyer.email,
      addressLines: details ? [details.addressLine, `${details.city} - ${details.pincode}`] : [],
    };
    const seller: InvoiceParty = {
      name: SELLER.name,
      gstin: SELLER.gstin,
      email: this.supportEmail,
      addressLines: [...SELLER.addressLines],
    };

    return tx.invoice.create({
      data: {
        workspaceId,
        paymentOrderId: order.id,
        number: await this.nextNumber(tx, now),
        isTest: this.isTest,
        issuedAt: now,
        seller,
        buyer,
        description: describe(order),
        periodStart: period?.periodStart ?? null,
        periodEnd: period?.periodEnd ?? null,
        placeOfSupply,
        sac: SELLER.sac,
        basePaise: order.basePaise,
        ...splitGst(order.gstPaise, SELLER.stateCode, placeOfSupply),
        totalPaise: order.totalPaise,
        gstPercent: Math.round((order.gstPaise * 10_000) / order.basePaise) / 100,
        paidAt: now,
        paymentReference: order.gatewayOrderId,
      },
    });
  }

  async list(workspaceId: string): Promise<InvoiceSummary[]> {
    const rows = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.invoice.findMany({ where: { workspaceId }, orderBy: { issuedAt: 'desc' }, take: 100 }),
    );
    return rows.map(summaryOf);
  }

  async get(workspaceId: string, id: string): Promise<Invoice> {
    const row = await this.prisma.withTenant(workspaceId, (tx) => tx.invoice.findFirst({ where: { id, workspaceId } }));
    if (!row) throw new DomainError(ErrorCode.NotFound, 'That invoice does not exist', 404);
    return {
      ...summaryOf(row),
      isTest: row.isTest,
      seller: row.seller as unknown as InvoiceParty,
      buyer: row.buyer as unknown as InvoiceParty,
      periodStart: row.periodStart?.toISOString() ?? null,
      periodEnd: row.periodEnd?.toISOString() ?? null,
      placeOfSupply: `${GST_STATES[row.placeOfSupply as GstStateCode] ?? ''} (${row.placeOfSupply})`,
      sac: row.sac,
      basePaise: row.basePaise,
      cgstPaise: row.cgstPaise,
      sgstPaise: row.sgstPaise,
      igstPaise: row.igstPaise,
      gstPercent: row.gstPercent,
      paidAt: row.paidAt.toISOString(),
      paymentReference: row.paymentReference,
    };
  }

  async details(workspaceId: string): Promise<BillingDetails | null> {
    const row = await this.prisma.withTenant(workspaceId, (tx) => tx.billingDetails.findUnique({ where: { workspaceId } }));
    if (!row) return null;
    const { legalName, gstin, addressLine, city, pincode, stateCode } = row;
    return { legalName, gstin, addressLine, city, pincode, stateCode: stateCode as GstStateCode };
  }

  async saveDetails(workspaceId: string, input: BillingDetails): Promise<BillingDetails> {
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.billingDetails.upsert({ where: { workspaceId }, create: { workspaceId, ...input }, update: input }),
    );
    return input;
  }

  // Test payments number in their own series, so they never leave holes in the real one.
  private async nextNumber(tx: TenantTx, now: Date): Promise<string> {
    const series = `${this.isTest ? 'TEST' : 'INV'}-${financialYearOf(now)}`;
    const [row] = await tx.$queryRaw<{ last_number: number }[]>(Prisma.sql`
      INSERT INTO invoice_counter (series, last_number) VALUES (${series}, 1)
      ON CONFLICT (series) DO UPDATE SET last_number = invoice_counter.last_number + 1
      RETURNING last_number`);
    if (!row) throw new DomainError(ErrorCode.Internal, 'Could not number the invoice', 500);
    return formatInvoiceNumber(series, row.last_number);
  }
}

function describe(order: PaymentOrder): string {
  if (order.purpose === 'plan' && order.planCode && isPaidPlan(order.planCode)) {
    return `MarketPilot ${PLANS[order.planCode].name} plan, 1 month`;
  }
  return `MarketPilot credit top-up, ${order.credits ?? 0} credits`;
}

function summaryOf(row: InvoiceRow): InvoiceSummary {
  return {
    id: row.id,
    number: row.number,
    issuedAt: row.issuedAt.toISOString(),
    description: row.description,
    totalPaise: row.totalPaise,
  };
}
