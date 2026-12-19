// Prices arrive in paise. Whole rupees show without decimals; GST lines keep two.
export function formatRupees(paise: number): string {
  const rupees = paise / 100;
  return `₹${rupees.toLocaleString('en-IN', { minimumFractionDigits: Number.isInteger(rupees) ? 0 : 2, maximumFractionDigits: 2 })}`;
}

// Credits shrink in small steps, so one decimal is enough. Never rounds up: 0.96 shows as 0.9, never as a credit that is not there.
export function formatCredits(credits: number): string {
  const floored = Math.floor(Math.max(credits, 0) * 10) / 10;
  return floored.toLocaleString('en-IN', { maximumFractionDigits: 1 });
}
