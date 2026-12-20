// Dollars per million tokens, for calls where the gateway reported no cost. Close to the list prices in
// docs/PRICING_COSTS.md; an unknown model is priced like the dearest one so we never undercharge.
const PRICES: ReadonlyArray<{ match: string; input: number; output: number }> = [
  { match: 'haiku', input: 0.1, output: 0.5 },
  { match: 'sonnet', input: 2, output: 10 },
  { match: 'embedding', input: 0.13, output: 0 },
];
const FALLBACK = { input: 2, output: 10 };

// Video providers that report no price (Higgsfield) are charged at this rate, near the dearest clip model in
// docs/PRICING_COSTS.md, so a missing figure never means a free clip.
export const FALLBACK_VIDEO_USD_PER_SECOND = 0.16;

const IMAGE_USD = 0.06;

// What a batch of reel visuals is expected to cost, to refuse it up front when the balance is too small.
export function estimateReelVisualsUsd(pictures: number, clipSeconds: number): number {
  return pictures * IMAGE_USD + clipSeconds * FALLBACK_VIDEO_USD_PER_SECOND;
}

export interface UsageLike {
  model: string;
  promptTokens: number;
  completionTokens: number;
  costUsd: number | null;
}

// The provider's own figure wins; only a missing one is estimated.
export function costOf(usage: UsageLike): number {
  if (usage.costUsd !== null) return usage.costUsd;
  const price = PRICES.find((p) => usage.model.toLowerCase().includes(p.match)) ?? FALLBACK;
  return (usage.promptTokens * price.input + usage.completionTokens * price.output) / 1_000_000;
}
