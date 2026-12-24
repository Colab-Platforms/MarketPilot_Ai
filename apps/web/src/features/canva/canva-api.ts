import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  canvaConnectStartSchema,
  canvaImportResultSchema,
  canvaSaveResultSchema,
  canvaSessionListSchema,
  canvaSessionOpenResultSchema,
  canvaStatusSchema,
  type CanvaSaveResult,
} from '@marketpilot/contracts';
import { apiRequest } from '@/lib/api-client';
import { assetsKey } from '@/features/library/library-api';

export const canvaKey = ['canva'] as const;
export const canvaSessionsKey = [...canvaKey, 'sessions'] as const;

export function useCanvaStatus() {
  return useQuery({
    queryKey: [...canvaKey, 'status'],
    queryFn: async () => canvaStatusSchema.parse(await apiRequest('/integrations/canva')),
  });
}

// The first page of the member's sessions, newest first. Pictures are matched to sessions on the client.
export function useCanvaSessions(enabled: boolean) {
  return useQuery({
    queryKey: canvaSessionsKey,
    enabled,
    placeholderData: keepPreviousData,
    queryFn: async () => canvaSessionListSchema.parse(await apiRequest('/integrations/canva/sessions')),
  });
}

export function useConnectCanva() {
  return useMutation({
    mutationFn: async () => canvaConnectStartSchema.parse(await apiRequest('/integrations/canva/connect', { method: 'POST' })),
  });
}

export function useDisconnectCanva() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest<void>('/integrations/canva', { method: 'DELETE' }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: canvaKey }),
  });
}

// The idempotency key is made once per click, so a retried click returns the same design session.
export function useCreateCanvaDesign() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async ({ assetId, idempotencyKey }: { assetId: string; idempotencyKey: string }) =>
      canvaImportResultSchema.parse(
        await apiRequest('/integrations/canva/designs', { method: 'POST', body: { assetId }, idempotencyKey }),
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: canvaSessionsKey }),
  });
}

export function useOpenCanvaSession() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string) =>
      canvaSessionOpenResultSchema.parse(
        await apiRequest(`/integrations/canva/sessions/${sessionId}/open`, { method: 'POST' }),
      ),
    onSettled: () => queryClient.invalidateQueries({ queryKey: canvaSessionsKey }),
  });
}

// The server returns the same copy on every repeat, so saving twice is safe.
export function useSaveCanvaEdit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (sessionId: string): Promise<CanvaSaveResult> =>
      canvaSaveResultSchema.parse(
        await apiRequest(`/integrations/canva/sessions/${sessionId}/save-to-library`, { method: 'POST' }),
      ),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: assetsKey }),
    onSettled: () => queryClient.invalidateQueries({ queryKey: canvaSessionsKey }),
  });
}
