import { z } from 'zod';

// An offering is what a business sells: a product or a service. Wherever Studio takes a
// `productId`, it is the id of either one; the kind is read from the catalogue.
export const offeringKindSchema = z.enum(['product', 'service']);
export type OfferingKind = z.infer<typeof offeringKindSchema>;
