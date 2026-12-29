import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  strategyIntakeResponseSchema,
  strategyResponseSchema,
  type EditStrategy,
  type StrategyIntake,
  type StrategyResponse,
} from '@marketpilot/contracts';
import { apiRequest } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';

const POLL_MS = 4000;
export const strategyKey = ['strategy'] as const;

const send = async (path: string, options: Parameters<typeof apiRequest>[1]): Promise<StrategyResponse> =>
  strategyResponseSchema.parse(await apiRequest(path, options));

export function useStrategy() {
  const signedIn = useAuthStore((state) => state.context !== null);
  return useQuery({
    queryKey: strategyKey,
    enabled: signedIn,
    queryFn: () => send('/strategy', {}),
    refetchInterval: (query) => (query.state.data?.draft?.status === 'generating' ? POLL_MS : false),
  });
}

export function useStrategyIntake(enabled: boolean) {
  return useQuery({
    queryKey: [...strategyKey, 'intake'],
    enabled,
    // The form holds the owner's typing, so it is not refilled underneath them.
    staleTime: Infinity,
    gcTime: 0,
    queryFn: async () => strategyIntakeResponseSchema.parse(await apiRequest('/strategy/intake')),
  });
}

function useStrategyMutation<T>(run: (input: T) => Promise<StrategyResponse>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    onSuccess: (data) => {
      queryClient.setQueryData(strategyKey, data);
      // An approval changes what today's ideas are made from.
      void queryClient.invalidateQueries({ queryKey: ['studio', 'ideas'] });
    },
  });
}

export const useBuildStrategy = () =>
  useStrategyMutation(({ intake, idempotencyKey }: { intake: StrategyIntake; idempotencyKey: string }) =>
    send('/strategy', { method: 'POST', body: intake, idempotencyKey }),
  );

export const useReviseStrategy = () => useStrategyMutation((_: void) => send('/strategy/revise', { method: 'POST' }));

export const useEditStrategy = () =>
  useStrategyMutation(({ id, edit }: { id: string; edit: EditStrategy }) => send(`/strategy/${id}`, { method: 'PATCH', body: edit }));

export const useApproveStrategy = () =>
  useStrategyMutation(({ id, revision }: { id: string; revision: number }) =>
    send(`/strategy/${id}/approve`, { method: 'POST', body: { revision } }),
  );
