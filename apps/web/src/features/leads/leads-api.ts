import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  leadsResponseSchema,
  leadStatusResponseSchema,
  startLeadSearchResponseSchema,
  type LeadsQuery,
  type LeadsResponse,
  type LeadStatus,
  type StartLeadSearchInput,
} from '@marketpilot/contracts';
import { apiFetch, apiRequest } from '@/lib/api-client';

export const leadsKey = ['leads'] as const;
// The search runs for minutes; this is how often the page asks for progress meanwhile.
const POLL_MS = 30_000;

function toQueryString(query: LeadsQuery): string {
  const params = new URLSearchParams({ page: String(query.page), pageSize: String(query.pageSize), sort: query.sort });
  if (query.status) params.set('status', query.status);
  if (query.leadType) params.set('leadType', query.leadType);
  if (query.q) params.set('q', query.q);
  return params.toString();
}

export function useLeads(query: LeadsQuery) {
  return useQuery({
    queryKey: [...leadsKey, query],
    queryFn: async (): Promise<LeadsResponse> =>
      leadsResponseSchema.parse(await apiRequest(`/leads?${toQueryString(query)}`)),
    placeholderData: keepPreviousData,
    refetchInterval: (state) => {
      const status = state.state.data?.search?.status;
      return status === 'pending' || status === 'processing' ? POLL_MS : false;
    },
  });
}

export function useStartLeadSearch() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: StartLeadSearchInput) =>
      startLeadSearchResponseSchema.parse(await apiRequest('/leads/search', { method: 'POST', body: input })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leadsKey }),
  });
}

export function useMarkLead() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (input: { id: string; status: LeadStatus }) =>
      leadStatusResponseSchema.parse(
        await apiRequest(`/leads/${encodeURIComponent(input.id)}/status`, { method: 'PUT', body: { status: input.status } }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: leadsKey }),
  });
}

// The export needs the sign-in token, so it is fetched and saved from here rather than linked.
export async function downloadLeadsCsv(): Promise<void> {
  const blob = await (await apiFetch('/leads/export')).blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'leads.csv';
  link.click();
  URL.revokeObjectURL(url);
}
