import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { trackingOverviewSchema } from '@marketpilot/contracts';
import { apiRequest } from '@/lib/api-client';

const trackingKey = ['research', 'accounts'] as const;

export function useTracking(days: number) {
  return useQuery({
    queryKey: [...trackingKey, days],
    queryFn: async () => trackingOverviewSchema.parse(await apiRequest(`/research/accounts?days=${days}`)),
  });
}

function useTrackingMutation<TInput>(send: (input: TInput) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: send,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: trackingKey }),
  });
}

export const useTrackAccount = () =>
  useTrackingMutation((username: string) => apiRequest<void>('/research/accounts', { method: 'POST', body: { username } }));

export const useRefreshAccount = () =>
  useTrackingMutation((id: string) => apiRequest<void>(`/research/accounts/${id}/refresh`, { method: 'POST', body: {} }));

export const useStopTracking = () =>
  useTrackingMutation((id: string) => apiRequest<void>(`/research/accounts/${id}`, { method: 'DELETE' }));
