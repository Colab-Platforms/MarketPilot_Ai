// The popup that signs the member in to Canva, the return from the Canva editor, and the messages that bring those
// results back. The results travel over a BroadcastChannel, which only pages of this same origin can read. They carry
// fixed words and, for an edit, the session ID only. The composer then reads the real state from the API, so a message
// is never trusted alone.

export const CANVA_CHANNEL = 'marketpilot-canva';
export const CANVA_POPUP_NAME = 'marketpilot-canva-connect';

export const CANVA_RESULTS = ['connected', 'cancelled', 'failed', 'edited', 'edit-expired', 'edit-failed'] as const;
export type CanvaResult = (typeof CANVA_RESULTS)[number];

export interface CanvaReturnMessage {
  type: 'canva-return';
  result: CanvaResult;
  sessionId?: string;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isCanvaResult(value: unknown): value is CanvaResult {
  return typeof value === 'string' && (CANVA_RESULTS as readonly string[]).includes(value);
}

export function isCanvaSessionId(value: unknown): value is string {
  return typeof value === 'string' && UUID.test(value);
}

export function isCanvaReturnMessage(value: unknown): value is CanvaReturnMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Record<string, unknown>;
  if (message.type !== 'canva-return' || !isCanvaResult(message.result)) return false;
  return message.sessionId === undefined || isCanvaSessionId(message.sessionId);
}

// Opened on the click itself, so browsers allow it. The address is filled in once the connect request returns.
export function openCanvaPopup(): Window | null {
  return window.open('', CANVA_POPUP_NAME, 'width=640,height=760');
}

// Subscribes to results from the popup and the editor return. Returns a function that stops listening.
export function listenForCanvaReturn(onResult: (result: CanvaResult, sessionId?: string) => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => undefined;
  const channel = new BroadcastChannel(CANVA_CHANNEL);
  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (isCanvaReturnMessage(event.data)) onResult(event.data.result, event.data.sessionId);
  };
  return () => channel.close();
}

export function sendCanvaReturn(result: CanvaResult, sessionId?: string): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CANVA_CHANNEL);
  const message: CanvaReturnMessage = sessionId ? { type: 'canva-return', result, sessionId } : { type: 'canva-return', result };
  channel.postMessage(message);
  channel.close();
}
