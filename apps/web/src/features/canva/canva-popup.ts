// The popup that signs the member in to Canva, and the message that brings the result back. The result travels over a
// BroadcastChannel, which only pages of this same origin can read. It carries one of three fixed words and nothing
// else. The composer then reads the real connection status from the API, so the message is never trusted alone.

export const CANVA_CHANNEL = 'marketpilot-canva';
export const CANVA_POPUP_NAME = 'marketpilot-canva-connect';

export const CANVA_RESULTS = ['connected', 'cancelled', 'failed'] as const;
export type CanvaResult = (typeof CANVA_RESULTS)[number];

export interface CanvaReturnMessage {
  type: 'canva-return';
  result: CanvaResult;
}

export function isCanvaResult(value: unknown): value is CanvaResult {
  return typeof value === 'string' && (CANVA_RESULTS as readonly string[]).includes(value);
}

export function isCanvaReturnMessage(value: unknown): value is CanvaReturnMessage {
  if (!value || typeof value !== 'object') return false;
  const message = value as Record<string, unknown>;
  return message.type === 'canva-return' && isCanvaResult(message.result);
}

// Opened on the click itself, so browsers allow it. The address is filled in once the connect request returns.
export function openCanvaPopup(): Window | null {
  return window.open('', CANVA_POPUP_NAME, 'width=640,height=760');
}

// Subscribes to results from the popup. Returns a function that stops listening.
export function listenForCanvaReturn(onResult: (result: CanvaResult) => void): () => void {
  if (typeof BroadcastChannel === 'undefined') return () => undefined;
  const channel = new BroadcastChannel(CANVA_CHANNEL);
  channel.onmessage = (event: MessageEvent<unknown>) => {
    if (isCanvaReturnMessage(event.data)) onResult(event.data.result);
  };
  return () => channel.close();
}

export function sendCanvaReturn(result: CanvaResult): void {
  if (typeof BroadcastChannel === 'undefined') return;
  const channel = new BroadcastChannel(CANVA_CHANNEL);
  const message: CanvaReturnMessage = { type: 'canva-return', result };
  channel.postMessage(message);
  channel.close();
}
