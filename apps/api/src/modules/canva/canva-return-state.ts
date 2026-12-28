// Canva sends back the correlation state we gave it. It is limited to 50 characters, so the workspace and the session
// are packed as two 16-byte values in base64url. The workspace is needed to read the session under row-level security.
const COMPACT_ID = /^[A-Za-z0-9_-]{22}$/;

export interface CorrelatedSession {
  workspaceId: string;
  sessionId: string;
}

export function correlationStateOf(workspaceId: string, sessionId: string): string {
  return `${compact(workspaceId)}.${compact(sessionId)}`;
}

export function parseCorrelationState(value: string): CorrelatedSession | null {
  const [workspace, session, extra] = value.split('.');
  if (extra !== undefined || !workspace || !session) return null;
  if (!COMPACT_ID.test(workspace) || !COMPACT_ID.test(session)) return null;
  return { workspaceId: expand(workspace), sessionId: expand(session) };
}

// Adds Canva's target_state to an edit address: the JSON, base64url encoded without padding.
export function withReturnState(editUrl: string, correlationState: string): string {
  const payload = { schema: 'v1', return_navigation: { correlation_state: correlationState } };
  const url = new URL(editUrl);
  url.searchParams.set('target_state', Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url'));
  return url.toString();
}

function compact(uuid: string): string {
  return Buffer.from(uuid.replace(/-/g, ''), 'hex').toString('base64url');
}

function expand(compacted: string): string {
  const hex = Buffer.from(compacted, 'base64url').toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}
