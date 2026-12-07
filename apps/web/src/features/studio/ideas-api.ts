import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  dailyIdeaSchema,
  ideasResponseSchema,
  type IdeaKind,
  type IdeasResponse,
} from '@marketpilot/contracts';
import { apiRequest } from '@/lib/api-client';

const POLL_MS = 4000;
export const ideasKey = (kind: IdeaKind) => ['studio', 'ideas', kind] as const;

const building = (data: IdeasResponse | undefined) =>
  data?.batch?.status === 'queued' || data?.batch?.status === 'running';

// Today's ideas. Asking for them queues the batch if it does not exist yet, so poll until it rests.
export function useIdeas(kind: IdeaKind, enabled = true) {
  return useQuery({
    queryKey: ideasKey(kind),
    queryFn: async (): Promise<IdeasResponse> =>
      ideasResponseSchema.parse(await apiRequest(`/studio/ideas?kind=${kind}`)),
    enabled,
    refetchInterval: (query) => (building(query.state.data) ? POLL_MS : false),
  });
}

function useMark(kind: IdeaKind, action: 'use' | 'dismiss') {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (id: string) =>
      dailyIdeaSchema.parse(await apiRequest(`/studio/ideas/${id}/${action}`, { method: 'POST' })),
    onSuccess: (idea) => {
      queryClient.setQueryData<IdeasResponse>(ideasKey(kind), (data) =>
        data?.batch
          ? {
              ...data,
              batch: {
                ...data.batch,
                ideas:
                  idea.status === 'dismissed'
                    ? data.batch.ideas.filter((i) => i.id !== idea.id)
                    : data.batch.ideas.map((i) => (i.id === idea.id ? idea : i)),
              },
            }
          : data,
      );
    },
  });
}

// Owner or admin: puts today's failed batch back in the queue, then the poll picks up the new state.
export function useRebuildIdeas(kind: IdeaKind) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: () => apiRequest(`/studio/ideas/rebuild?kind=${kind}`, { method: 'POST' }),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ideasKey(kind) }),
  });
}

export const useUseIdea = (kind: IdeaKind) => useMark(kind, 'use');
export const useDismissIdea = (kind: IdeaKind) => useMark(kind, 'dismiss');
