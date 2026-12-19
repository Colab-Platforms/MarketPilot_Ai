export { quoteWithGst } from '@marketpilot/contracts';

export interface CostConversion {
  costUsd: number;
  // Market USD to INR rate in force.
  usdInr: number;
  providerFeeMultiplier: number;
  creditValueInr: number;
}

export function costInr(c: CostConversion): number {
  return c.costUsd * c.usdInr * c.providerFeeMultiplier;
}

// Credits are metered from real cost, never from a price list. Rounded to 6 places, the ledger's precision.
export function creditsForCost(c: CostConversion): number {
  if (c.costUsd <= 0) return 0;
  return Math.round((costInr(c) / c.creditValueInr) * 1e6) / 1e6;
}
