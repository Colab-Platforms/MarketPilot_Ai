import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { learnedPreferenceListSchema, type LearnedPreferenceList } from '@marketpilot/contracts';
import { apiRequest } from '@/lib/api-client';

export const learnedKey = ['brand', 'learned'] as const;

const parse = async (request: Promise<unknown>): Promise<LearnedPreferenceList> =>
  learnedPreferenceListSchema.parse(await request);

export function useLearnedPreferences() {
  return useQuery({ queryKey: learnedKey, queryFn: () => parse(apiRequest('/brand/learned')) });
}

// Every change returns the fresh list, so the cache is replaced rather than refetched.
function useListMutation(send: (id: string) => Promise<unknown>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (id: string) => parse(send(id)),
    onSuccess: (list) => queryClient.setQueryData(learnedKey, list),
  });
}

export const useKeepLearned = () =>
  useListMutation((id) => apiRequest(`/brand/learned/${id}`, { method: 'PATCH', body: { keep: true } }));

export const useRemoveLearned = () => useListMutation((id) => apiRequest(`/brand/learned/${id}`, { method: 'DELETE' }));
