import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { plannerSchema, type Planner } from '@marketpilot/contracts';
import { calendarKey } from '@/features/calendar/calendar-api';
import { apiRequest } from '@/lib/api-client';

export const plannerKey = ['planner'] as const;
const POLL_MS = 4_000;

export const isPlanning = (planner: Planner | undefined): boolean =>
  planner?.run?.status === 'queued' || planner?.run?.status === 'running';

export function usePlanner() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: plannerKey,
    queryFn: async () => plannerSchema.parse(await apiRequest('/planner')),
    refetchInterval: (current) => (isPlanning(current.state.data) ? POLL_MS : false),
  });
  // Each new draft is a new post on the calendar.
  const progress = `${query.data?.run?.drafted}-${query.data?.run?.status}`;
  useEffect(() => {
    void queryClient.invalidateQueries({ queryKey: calendarKey });
  }, [progress, queryClient]);
  return query;
}

// No argument plans the week; a boolean turns weekly planning on or off.
export function usePlannerCommand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (enabled?: boolean) =>
      plannerSchema.parse(
        enabled === undefined
          ? await apiRequest('/planner/week', { method: 'POST' })
          : await apiRequest('/planner', { method: 'PUT', body: { enabled } }),
      ),
    onSuccess: (planner) => queryClient.setQueryData(plannerKey, planner),
  });
}
