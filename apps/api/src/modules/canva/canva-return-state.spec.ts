import { correlationStateOf, parseCorrelationState, withReturnState } from './canva-return-state';

const WORKSPACE = '11111111-2222-4333-8444-555555555555';
const SESSION = '66666666-7777-4888-8999-aaaaaaaaaaaa';
const EDIT_URL = 'https://www.canva.com/api/design/token-abc/edit';

describe('canva return state', () => {
  it('encodes workspace and session as a correlation state within Canva\'s 50 character limit', () => {
    const state = correlationStateOf(WORKSPACE, SESSION);
    expect(state.length).toBeLessThanOrEqual(50);
    expect(state).toMatch(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/);
  });

  it('parses back to the same workspace and session', () => {
    expect(parseCorrelationState(correlationStateOf(WORKSPACE, SESSION))).toEqual({ workspaceId: WORKSPACE, sessionId: SESSION });
  });

  it('rejects values that are not one of ours', () => {
    expect(parseCorrelationState('not-a-state')).toBeNull();
    expect(parseCorrelationState('')).toBeNull();
    expect(parseCorrelationState(`${'a'.repeat(22)}.${'b'.repeat(22)}.extra`)).toBeNull();
  });

  it('adds target_state as base64url JSON without padding, using the documented schema', () => {
    const url = new URL(withReturnState(EDIT_URL, correlationStateOf(WORKSPACE, SESSION)));
    const target = url.searchParams.get('target_state') ?? '';
    expect(target).not.toMatch(/=/);
    const decoded = JSON.parse(Buffer.from(target, 'base64url').toString('utf8'));
    expect(decoded).toEqual({
      schema: 'v1',
      return_navigation: { correlation_state: correlationStateOf(WORKSPACE, SESSION) },
    });
    expect(url.origin + url.pathname).toBe(EDIT_URL);
  });
});
