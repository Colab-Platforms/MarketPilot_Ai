import type { PaidPlanCode, PlanCode, PlanSummary, TopupPack, TopupPackCode } from '@marketpilot/contracts';

// Prices are in paise and exclude GST. Credits: 1 credit is about ₹5 of real AI cost, sized from
// the cost budget left after margin (docs/BILLING.md section 2).
export const PLANS: Record<PlanCode, PlanSummary> = {
  free: {
    code: 'free',
    name: 'Free',
    pricePaise: 0,
    entitlements: {
      monthlyCredits: 20,
      competitors: 1,
      scheduledPostsPerMonth: 2,
      aiCaptions: false,
      videoGeneration: false,
      analytics: 'limited',
      dailyIdeas: 'once',
      leadBot: false,
      canTopUp: false,
    },
  },
  starter: {
    code: 'starter',
    name: 'Starter',
    pricePaise: 149_900,
    entitlements: {
      monthlyCredits: 150,
      competitors: 5,
      scheduledPostsPerMonth: null,
      aiCaptions: true,
      videoGeneration: true,
      analytics: 'advanced',
      dailyIdeas: 'daily',
      leadBot: false,
      canTopUp: true,
    },
  },
  growth: {
    code: 'growth',
    name: 'Growth',
    pricePaise: 249_900,
    entitlements: {
      monthlyCredits: 250,
      competitors: 10,
      scheduledPostsPerMonth: null,
      aiCaptions: true,
      videoGeneration: true,
      analytics: 'advanced',
      dailyIdeas: 'daily',
      leadBot: true,
      canTopUp: true,
    },
  },
  // Sold through a conversation: no price and no checkout. Limits are set by hand per customer.
  enterprise: {
    code: 'enterprise',
    name: 'Enterprise',
    pricePaise: null,
    entitlements: {
      monthlyCredits: 0,
      competitors: 25,
      scheduledPostsPerMonth: null,
      aiCaptions: true,
      videoGeneration: true,
      analytics: 'advanced',
      dailyIdeas: 'daily',
      leadBot: true,
      canTopUp: true,
    },
  },
};

// Top-ups cost about ₹10 to ₹12 a credit, so margin stays at or above the plans'.
export const TOPUP_PACKS: Record<TopupPackCode, TopupPack> = {
  credits_50: { code: 'credits_50', credits: 50, pricePaise: 59_900 },
  credits_100: { code: 'credits_100', credits: 100, pricePaise: 114_900 },
  credits_250: { code: 'credits_250', credits: 250, pricePaise: 274_900 },
};

export const PERIOD_DAYS = 30;

export function planOf(code: string): PlanSummary {
  return PLANS[code as PlanCode] ?? PLANS.free;
}

export function isPaidPlan(code: string): code is PaidPlanCode {
  return code === 'starter' || code === 'growth';
}
