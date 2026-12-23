import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  billingCatalogSchema,
  billingSummarySchema,
  checkoutSessionSchema,
  creditEntrySchema,
  orderResultSchema,
  type CreateCheckout,
} from '@marketpilot/contracts';
import { z } from 'zod';
import { apiRequest } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';

export const billingKey = ['billing'] as const;
const FIRST_POLL_MS = 2_000;

export function useBillingSummary() {
  const signedIn = useAuthStore((state) => state.context !== null);
  return useQuery({
    queryKey: [...billingKey, 'summary'],
    enabled: signedIn,
    queryFn: async () => billingSummarySchema.parse(await apiRequest('/billing/summary')),
    // Credits move while the owner works, so the sidebar balance follows along.
    refetchInterval: 60_000,
  });
}

export function useBillingCatalog() {
  return useQuery({
    queryKey: [...billingKey, 'catalog'],
    staleTime: 10 * 60_000,
    queryFn: async () => billingCatalogSchema.parse(await apiRequest('/billing/catalog', { anonymous: true })),
  });
}

export function useCreditHistory(enabled: boolean) {
  return useQuery({
    queryKey: [...billingKey, 'history'],
    enabled,
    queryFn: async () => z.array(creditEntrySchema).parse(await apiRequest('/billing/history')),
  });
}

// One key per dialog opening: a double click returns the same checkout, a fresh opening starts a new order.
export function useStartCheckout() {
  return useMutation({
    mutationFn: async ({ choice, key }: { choice: CreateCheckout; key: string }) =>
      checkoutSessionSchema.parse(await apiRequest('/billing/checkout', { method: 'POST', body: choice, idempotencyKey: key })),
  });
}

// Asks the API, which asks Cashfree, until the payment has settled one way or the other.
export function useOrderResult(orderId: string | null) {
  const queryClient = useQueryClient();
  return useQuery({
    queryKey: [...billingKey, 'order', orderId],
    enabled: orderId !== null,
    queryFn: async () => {
      const result = orderResultSchema.parse(await apiRequest(`/billing/orders/${encodeURIComponent(orderId ?? '')}`));
      // Not awaited: this query lives under billingKey, so awaiting its own refetch would never resolve.
      if (result.status === 'paid') {
        void queryClient.invalidateQueries({ queryKey: billingKey, predicate: (query) => query.queryKey[billingKey.length] !== 'order' });
      }
      return result;
    },
    refetchInterval: (query) => (query.state.data?.status === 'created' ? FIRST_POLL_MS : false),
  });
}
