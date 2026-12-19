export interface Plan {
  name: string;
  // Rupees before GST. null for the plan sold through a conversation.
  monthlyPrice: number | null;
  credits: number | null;
  allowance: string;
  features: string[];
  cta: string;
  href: string;
  recommended?: boolean;
}

// Mirrors the plans in the API (apps/api/src/modules/billing/plans.ts). The signed-in billing screen reads the
// API's catalog; this copy only feeds the public page, so keep the two in step.
export const plans: Plan[] = [
  {
    name: 'Free',
    monthlyPrice: 0,
    credits: 20,
    allowance: '20 credits to try it',
    features: ['Social media audit', '1 competitor insight', '2 posts scheduled and published', 'Basic analytics', 'Daily ideas once'],
    cta: 'Start free',
    href: '/register',
  },
  {
    name: 'Starter',
    monthlyPrice: 1499,
    credits: 150,
    allowance: '150 credits every month',
    features: ['Everything in Free', 'Up to 5 competitors', 'AI captions and hashtags', 'Unlimited scheduled posts', 'Advanced analytics', 'Fresh ideas every day'],
    cta: 'Get Starter',
    href: '/register',
  },
  {
    name: 'Growth',
    monthlyPrice: 2499,
    credits: 250,
    allowance: '250 credits every month',
    features: ['Everything in Starter', 'In-depth competitor analysis', 'Lead generation bot', 'More credits for images and reels'],
    cta: 'Get Growth',
    href: '/register',
    recommended: true,
  },
  {
    name: 'Enterprise',
    monthlyPrice: null,
    credits: null,
    allowance: 'Custom credits and limits',
    features: ['More brands and people', 'Custom credit volume', 'Help from our team'],
    cta: 'Talk to us',
    href: '/enterprise',
  },
];

export const GST_PERCENT = 18;

export const formatRupees = (amount: number) => `₹${amount.toLocaleString('en-IN')}`;
