// What "Create a post" on a product carries over to the Create page, through its address.
export interface CreatePrefill {
  productId: string;
  offer: string;
}

export const OFFER_MAX_CHARS = 120;

export function createPostHref(productId: string, offer: string): string {
  const params = new URLSearchParams({ product: productId });
  if (offer.trim()) params.set('offer', offer.trim());
  return `/create?${params.toString()}`;
}

export function readCreatePrefill(params: { product?: string | string[]; offer?: string | string[] }): CreatePrefill | null {
  const { product, offer } = params;
  if (typeof product !== 'string') return null;
  return { productId: product, offer: typeof offer === 'string' ? offer.slice(0, OFFER_MAX_CHARS) : '' };
}
