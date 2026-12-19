import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { plannerSchema, type CreatePlanInput, type Planner, type UpdatePlanItem } from '@marketpilot/contracts';
import { calendarKey } from '@/features/calendar/calendar-api';
import { apiRequest } from '@/lib/api-client';

export const plannerKey = ['planner'] as const;
const POLL_MS = 4_000;

export const isPlanning = (planner: Planner | undefined): boolean =>
  planner?.run?.status === 'queued' || planner?.run?.status === 'running';

// Gathering ideas for a plan under preparation: the server finishes this without the owner.
const isPreparing = (planner: Planner | undefined): boolean => planner?.review?.status === 'building';

export function usePlanner() {
  const queryClient = useQueryClient();
  const query = useQuery({
    queryKey: plannerKey,
    queryFn: async () => plannerSchema.parse(await apiRequest('/planner')),
    refetchInterval: (current) => (isPlanning(current.state.data) || isPreparing(current.state.data) ? POLL_MS : false),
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

// Changes to a configured plan. Each one quotes the version it was made from, so a stale screen is refused.
export type PlanCommand =
  | { type: 'create'; settings: CreatePlanInput; idempotencyKey: string }
  | { type: 'item'; planId: string; itemId: string; version: number; change: Omit<UpdatePlanItem, 'version'> }
  | { type: 'confirm' | 'cancel'; planId: string; version: number };

function sendPlanCommand(command: PlanCommand): Promise<unknown> {
  if (command.type === 'create') {
    return apiRequest('/planner/plans', { method: 'POST', body: command.settings, idempotencyKey: command.idempotencyKey });
  }
  if (command.type === 'item') {
    return apiRequest(`/planner/plans/${command.planId}/items/${command.itemId}`, {
      method: 'PATCH',
      body: { version: command.version, ...command.change },
    });
  }
  return apiRequest(`/planner/plans/${command.planId}/${command.type}`, { method: 'POST', body: { version: command.version } });
}

export function usePlanCommand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: async (command: PlanCommand) => plannerSchema.parse(await sendPlanCommand(command)),
    onSuccess: (planner) => queryClient.setQueryData(plannerKey, planner),
    // A refused change means what is on screen is out of date; fetch the plan again.
    onError: () => queryClient.invalidateQueries({ queryKey: plannerKey }),
  });
}
