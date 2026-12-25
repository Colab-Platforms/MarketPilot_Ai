import { z } from 'zod';

export const planCodeSchema = z.enum(['free', 'starter', 'growth', 'enterprise']);
export type PlanCode = z.infer<typeof planCodeSchema>;

export const PAID_PLAN_CODES = ['starter', 'growth'] as const;
export const paidPlanCodeSchema = z.enum(PAID_PLAN_CODES);
export type PaidPlanCode = z.infer<typeof paidPlanCodeSchema>;

export const topupPackCodeSchema = z.enum(['credits_50', 'credits_100', 'credits_250']);
export type TopupPackCode = z.infer<typeof topupPackCodeSchema>;

// Plan rules that are not credits. Credits are metered from real cost and have no per-feature caps.
export const planEntitlementsSchema = z.object({
  monthlyCredits: z.number(),
  competitors: z.number().int(),
  scheduledPostsPerMonth: z.number().int().nullable(),
  aiCaptions: z.boolean(),
  videoGeneration: z.boolean(),
  analytics: z.enum(['limited', 'advanced']),
  dailyIdeas: z.enum(['once', 'daily']),
  leadBot: z.boolean(),
  canTopUp: z.boolean(),
});
export type PlanEntitlements = z.infer<typeof planEntitlementsSchema>;

export const planSummarySchema = z.object({
  code: planCodeSchema,
  name: z.string(),
  // Rupees before GST, in paise. null for plans sold through a conversation.
  pricePaise: z.number().int().nullable(),
  entitlements: planEntitlementsSchema,
});
export type PlanSummary = z.infer<typeof planSummarySchema>;

export const topupPackSchema = z.object({
  code: topupPackCodeSchema,
  credits: z.number().int(),
  pricePaise: z.number().int(),
});
export type TopupPack = z.infer<typeof topupPackSchema>;

export const priceQuoteSchema = z.object({
  basePaise: z.number().int(),
  gstPaise: z.number().int(),
  totalPaise: z.number().int(),
  gstPercent: z.number(),
});
export type PriceQuote = z.infer<typeof priceQuoteSchema>;

export const billingCatalogSchema = z.object({
  plans: z.array(planSummarySchema),
  topups: z.array(topupPackSchema),
  gstPercent: z.number(),
});
export type BillingCatalog = z.infer<typeof billingCatalogSchema>;

export const billingSummarySchema = z.object({
  plan: planSummarySchema,
  periodStart: z.string(),
  periodEnd: z.string(),
  credits: z.object({ plan: z.number(), topup: z.number(), total: z.number() }),
  scheduledPostsUsed: z.number().int(),
});
export type BillingSummary = z.infer<typeof billingSummarySchema>;

export const creditEntrySchema = z.object({
  id: z.string().uuid(),
  kind: z.string(),
  feature: z.string().nullable(),
  delta: z.number(),
  createdAt: z.string(),
});
export type CreditEntry = z.infer<typeof creditEntrySchema>;

export const createCheckoutSchema = z.discriminatedUnion('purpose', [
  z.object({ purpose: z.literal('plan'), plan: paidPlanCodeSchema }),
  z.object({ purpose: z.literal('topup'), pack: topupPackCodeSchema }),
]);
export type CreateCheckout = z.infer<typeof createCheckoutSchema>;

export const checkoutSessionSchema = z.object({
  orderId: z.string(),
  paymentSessionId: z.string(),
  mode: z.enum(['sandbox', 'production']),
  quote: priceQuoteSchema,
});
export type CheckoutSession = z.infer<typeof checkoutSessionSchema>;

export const orderStatusSchema = z.enum(['created', 'paid', 'failed', 'expired']);
export const orderResultSchema = z.object({
  orderId: z.string(),
  status: orderStatusSchema,
  purpose: z.enum(['plan', 'topup']),
});
export type OrderResult = z.infer<typeof orderResultSchema>;

export const enterpriseInquirySchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(200),
  phone: z.string().trim().min(7).max(20),
  company: z.string().trim().min(2).max(160),
  teamSize: z.string().trim().max(40).optional(),
  message: z.string().trim().max(2000).optional(),
});
export type EnterpriseInquiry = z.infer<typeof enterpriseInquirySchema>;

// Prices are paise before GST. One rounding rule on both sides, so the dialog total equals the charged total.
export function quoteWithGst(basePaise: number, gstPercent: number): PriceQuote {
  const gstPaise = Math.round((basePaise * gstPercent) / 100);
  return { basePaise, gstPaise, totalPaise: basePaise + gstPaise, gstPercent };
}
export * from './invoice';
