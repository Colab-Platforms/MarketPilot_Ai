import type { AccountType, OnboardingStep } from '@marketpilot/contracts';

// Wording lives in the `onboarding` catalog (apps/web/src/messages). This file holds only the
// structure: ids, values and what each choice maps onto in the profile.

export const stepLabelKey = (step: OnboardingStep, track: AccountType) =>
  step === 'basics' && track === 'creator' ? 'basicsCreator' : step;

export type BuyOption = 'online' | 'shop' | 'whatsapp';

// Each answer maps onto the profile's sales channel options.
export const BUY_OPTIONS: { id: BuyOption; channels: string[] }[] = [
  { id: 'online', channels: ['website', 'marketplace'] },
  { id: 'shop', channels: ['store'] },
  { id: 'whatsapp', channels: ['whatsapp', 'phone'] },
];

export function channelsFor(buys: readonly BuyOption[]): string[] {
  return [...new Set(BUY_OPTIONS.filter((o) => buys.includes(o.id)).flatMap((o) => o.channels))];
}

export function buysFrom(channels: readonly string[] | undefined): BuyOption[] {
  if (!channels) return [];
  return BUY_OPTIONS.filter((o) => o.channels.some((c) => channels.includes(c))).map((o) => o.id);
}

// Tone values are the profile's TONES; the design shows four of them with an example line.
export const TONE_VALUES = ['friendly', 'professional', 'bold', 'premium'] as const;
export type ToneValue = (typeof TONE_VALUES)[number];

export const AVOID_SUGGESTIONS = ['politics', 'religion', 'competitors', 'discounts'] as const;

// Goal values are the profile's OBJECTIVES.
export const GOAL_VALUES = {
  business: ['leads', 'sales', 'footfall', 'awareness'],
  creator: ['followers', 'engagement', 'sales', 'awareness'],
} as const;

export const REACH_VALUES = ['local', 'state', 'india', 'global'] as const;

export const BUDGET_CHIPS = [
  { value: 'none', amount: 0 },
  { value: 'up5k', amount: 5000 },
  { value: 'up15k', amount: 15000 },
  { value: 'custom', amount: null },
] as const;
