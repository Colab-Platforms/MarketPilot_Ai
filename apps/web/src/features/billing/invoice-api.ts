import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import { billingDetailsSchema, invoiceSchema, invoiceSummarySchema, type BillingDetails } from '@marketpilot/contracts';
import { apiRequest } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';
import { billingKey } from './billing-api';

const detailsKey = [...billingKey, 'details'];
const detailsResponse = z.object({ details: billingDetailsSchema.nullable() });

export function useInvoices() {
  return useQuery({
    queryKey: [...billingKey, 'invoices'],
    queryFn: async () => z.array(invoiceSummarySchema).parse(await apiRequest('/billing/invoices')),
  });
}

export function useInvoice(id: string) {
  const signedIn = useAuthStore((state) => state.context !== null);
  return useQuery({
    queryKey: [...billingKey, 'invoice', id],
    enabled: signedIn,
    queryFn: async () => invoiceSchema.parse(await apiRequest(`/billing/invoices/${encodeURIComponent(id)}`)),
  });
}

export function useBillingDetails() {
  return useQuery({
    queryKey: detailsKey,
    queryFn: async () => detailsResponse.parse(await apiRequest('/billing/details')).details,
  });
}

export function useSaveBillingDetails() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (details: BillingDetails) =>
      billingDetailsSchema.parse(await apiRequest('/billing/details', { method: 'PUT', body: details })),
    onSuccess: (saved) => queryClient.setQueryData(detailsKey, saved),
  });
}
