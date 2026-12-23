import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { connectionListSchema, connectStartSchema, metaDataDeletionResultSchema } from '@marketpilot/contracts';
import { apiRequest } from '@/lib/api-client';

export const connectionsKey = ['connections'] as const;

export function useConnections() {
  return useQuery({
    queryKey: connectionsKey,
    queryFn: async () => connectionListSchema.parse(await apiRequest('/integrations/connections')),
  });
}

// Meta's login page takes over the tab; the API sends the browser back to Settings afterwards.
export function useStartMetaConnect() {
  return useMutation({
    mutationFn: async () => connectStartSchema.parse(await apiRequest('/integrations/meta/start', { method: 'POST' })),
    onSuccess: ({ url }) => window.location.assign(url),
  });
}

export function useDisconnect() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => apiRequest<void>(`/integrations/connections/${id}`, { method: 'DELETE' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: connectionsKey }),
  });
}

export function useDeleteMetaData() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async () => metaDataDeletionResultSchema.parse(await apiRequest('/integrations/meta/data', { method: 'DELETE' })),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: connectionsKey }),
  });
}
