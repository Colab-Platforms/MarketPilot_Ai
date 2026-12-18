import { createHash } from 'node:crypto';

export const ALL_PRODUCTS_SCOPE = 'all';

// Which products a batch of ideas is about. The same selection always gives the same key, whatever
// order it was picked in, so a repeat plan reuses the batch it already paid for.
export function scopeOf(productIds: readonly string[]): string {
  if (productIds.length === 0) return ALL_PRODUCTS_SCOPE;
  const digest = createHash('sha256').update([...productIds].sort().join(',')).digest('hex');
  return `products:${digest.slice(0, 24)}`;
}
