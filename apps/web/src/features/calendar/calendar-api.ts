import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  calendarSchema,
  captionRewriteSchema,
  postSchema,
  readyToScheduleSchema,
  type CreatePostInput,
  type Post,
  type UpdatePostInput,
} from '@marketpilot/contracts';
import { apiRequest } from '@/lib/api-client';

export const calendarKey = ['calendar'] as const;

export function useCalendar(from: string, to: string) {
  return useQuery({
    queryKey: [...calendarKey, from, to],
    queryFn: async () => calendarSchema.parse(await apiRequest(`/calendar?from=${from}&to=${to}`)),
    placeholderData: keepPreviousData,
  });
}

export function useReadyToSchedule() {
  return useQuery({
    queryKey: [...calendarKey, 'ready'],
    queryFn: async () => readyToScheduleSchema.parse(await apiRequest('/calendar/ready')),
  });
}

export type PostCommand =
  | { type: 'create'; body: CreatePostInput; idempotencyKey: string }
  // Content first, then the time, so a changed time is applied to the saved version.
  | { type: 'save'; post: Post; content: UpdatePostInput | null; schedule: { day: string; time: string } | null }
  | { type: 'approve' | 'unschedule'; post: Post }
  | { type: 'reject'; post: Post; note: string }
  | { type: 'remove'; post: Post };

async function send(path: string, method: string, body?: unknown, idempotencyKey?: string): Promise<Post> {
  return postSchema.parse(await apiRequest(path, { method, body, idempotencyKey }));
}

async function run(command: PostCommand): Promise<void> {
  if (command.type === 'create') {
    await send('/posts', 'POST', command.body, command.idempotencyKey);
    return;
  }
  const path = `/posts/${command.post.id}`;
  const { version } = command.post;
  if (command.type === 'remove') return apiRequest<void>(path, { method: 'DELETE' });
  if (command.type === 'save') {
    let current = command.post;
    if (command.content) current = await send(path, 'PATCH', command.content);
    if (command.schedule) {
      await send(`${path}/schedule`, 'PUT', { ...command.schedule, version: current.version });
    }
    return;
  }
  const body = command.type === 'reject' ? { version, note: command.note } : { version };
  await send(`${path}/${command.type}`, 'POST', body);
}

export function usePostCommand() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: run,
    // Also after a failure: a conflict means what is on screen is out of date.
    onSettled: () => queryClient.invalidateQueries({ queryKey: calendarKey }),
  });
}

// A preview of a new caption for a planner post. Saves nothing; applying goes through the post's own update.
export function useCaptionRewrite() {
  return useMutation({
    mutationFn: async (input: { postId: string; version: number; instruction: string; requestId: string }) =>
      captionRewriteSchema.parse(
        await apiRequest(`/posts/${input.postId}/caption/rewrite`, {
          method: 'POST',
          body: { version: input.version, instruction: input.instruction, requestId: input.requestId },
        }),
      ),
  });
}
