import type { OfferingKind } from '@marketpilot/contracts';
import { useProducts, useServices } from '@/features/profile/profile-api';

export interface OfferingChoice {
  id: string;
  name: string;
  kind: OfferingKind;
  category: string | null;
  hasPhotos: boolean;
}

// Everything the business sells, as the Create pickers show it: products first, then services.
export function useOfferings(enabled: boolean) {
  const products = useProducts(enabled);
  const services = useServices(enabled);
  const offerings: OfferingChoice[] = [
    ...(products.data?.products ?? []).map((p) => ({
      id: p.id,
      name: p.name,
      kind: 'product' as const,
      category: p.category,
      hasPhotos: p.imageUrls.length > 0 || Boolean(p.imageUrl),
    })),
    ...(services.data?.services ?? []).map((s) => ({
      id: s.id,
      name: s.name,
      kind: 'service' as const,
      category: null,
      hasPhotos: false,
    })),
  ];
  return { offerings, isPending: products.isPending || services.isPending };
}
