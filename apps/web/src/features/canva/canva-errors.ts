import { ApiError } from '@/lib/api-client';

export type CanvaErrorKey = 'reconnect' | 'noAccess' | 'gone' | 'rate' | 'unavailable' | 'generic';

// What to show for a failed Canva request. Known statuses use the app's own wording. Anything else shows the server's
// message, which is written for people and never includes a token or a Canva response body.
export function canvaErrorFor(error: unknown): { key: CanvaErrorKey } | { message: string } {
  if (!(error instanceof ApiError)) return { key: 'generic' };
  if (error.status === 409 && error.code === 'forbidden') return { key: 'noAccess' };
  if (error.status === 409 && error.message === 'Reconnect Canva to continue') return { key: 'reconnect' };
  if (error.status === 410) return { key: 'gone' };
  if (error.status === 429) return { key: 'rate' };
  if (error.status === 503) return { key: 'unavailable' };
  return { message: error.message };
}
