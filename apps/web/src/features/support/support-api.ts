import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { z } from 'zod';
import {
  staffThreadSchema,
  staffTicketSchema,
  supportAccessSchema,
  supportThreadSchema,
  supportTicketSchema,
  type CreateTicketInput,
  type SupportStatus,
} from '@marketpilot/contracts';
import { apiRequest } from '@/lib/api-client';

const root = ['support'] as const;

export function useTickets() {
  return useQuery({
    queryKey: [...root, 'mine'],
    queryFn: async () => z.array(supportTicketSchema).parse(await apiRequest('/support/tickets')),
  });
}

export function useThread(id: string) {
  return useQuery({
    queryKey: [...root, 'thread', id],
    queryFn: async () => supportThreadSchema.parse(await apiRequest(`/support/tickets/${id}`)),
  });
}

function useSupportMutation<TInput, TResult>(run: (input: TInput) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({ mutationFn: run, onSuccess: () => queryClient.invalidateQueries({ queryKey: root }) });
}

export function useCreateTicket() {
  return useSupportMutation(async (input: CreateTicketInput) =>
    supportThreadSchema.parse(await apiRequest('/support/tickets', { method: 'POST', body: input })),
  );
}

export function useReply(base: 'tickets' | 'staff/tickets', id: string) {
  return useSupportMutation((body: string) => apiRequest(`/support/${base}/${id}/messages`, { method: 'POST', body: { body } }));
}

export function useCloseTicket(base: 'tickets' | 'staff/tickets', id: string) {
  return useSupportMutation<void, unknown>(() => apiRequest(`/support/${base}/${id}/close`, { method: 'POST' }));
}

export function useSupportAccess() {
  return useQuery({
    queryKey: [...root, 'access'],
    queryFn: async () => supportAccessSchema.parse(await apiRequest('/support/staff/access')),
    staleTime: Infinity,
  });
}

export function useStaffTickets(status: SupportStatus, enabled: boolean) {
  return useQuery({
    queryKey: [...root, 'staff', status],
    queryFn: async () => z.array(staffTicketSchema).parse(await apiRequest(`/support/staff/tickets?status=${status}`)),
    enabled,
  });
}

export function useStaffThread(id: string) {
  return useQuery({
    queryKey: [...root, 'staff-thread', id],
    queryFn: async () => staffThreadSchema.parse(await apiRequest(`/support/staff/tickets/${id}`)),
  });
}
