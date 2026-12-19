import { LlmError } from '@/infra/llm-providers';
import { RetryBackoff, isTransientError } from './retry-backoff';

describe('isTransientError', () => {
  it('treats briefly unavailable databases and busy transactions as temporary', () => {
    for (const code of ['P1001', 'P2024', 'P2028', 'P2034']) expect(isTransientError({ code })).toBe(true);
  });

  it('does not treat a constraint violation or an unknown error as temporary', () => {
    expect(isTransientError({ code: 'P2002' })).toBe(false);
    expect(isTransientError(new Error('boom'))).toBe(false);
  });

  it('treats temporary model failures as temporary, and refused answers as final', () => {
    expect(isTransientError(new LlmError('timeout', 'slow'))).toBe(true);
    expect(isTransientError(new LlmError('upstream', 'down'))).toBe(true);
    expect(isTransientError(new LlmError('invalid_output', 'bad json'))).toBe(false);
    expect(isTransientError(new LlmError('auth', 'bad key'))).toBe(false);
  });
});

describe('RetryBackoff', () => {
  it('doubles the wait for each consecutive failure, up to the cap', () => {
    const backoff = new RetryBackoff(30_000, 120_000, 10);
    expect([1, 2, 3, 4, 5].map(() => backoff.next('plan'))).toEqual([30_000, 60_000, 120_000, 120_000, 120_000]);
  });

  it('gives up after the maximum number of consecutive failures', () => {
    const backoff = new RetryBackoff(1_000, 10_000, 3);
    expect(backoff.next('plan')).toBe(1_000);
    expect(backoff.next('plan')).toBe(2_000);
    expect(backoff.next('plan')).toBeNull();
  });

  it('starts again after a successful step, and keeps plans apart', () => {
    const backoff = new RetryBackoff(1_000, 10_000, 5);
    backoff.next('a');
    backoff.next('a');
    expect(backoff.next('b')).toBe(1_000);
    backoff.reset('a');
    expect(backoff.next('a')).toBe(1_000);
  });
});
