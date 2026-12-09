import { classify } from './meta-publish.api';

describe('classify', () => {
  it('treats an expired or invalid token as an auth failure', () => {
    expect(classify({ code: 190 })).toBe('auth');
    expect(classify({ code: 102 })).toBe('auth');
  });

  it('treats rate limits and flagged transient errors as retryable', () => {
    expect(classify({ code: 4 })).toBe('transient');
    expect(classify({ code: 17 })).toBe('transient');
    expect(classify({ code: 100, is_transient: true })).toBe('transient');
  });

  it('treats everything else as a refusal of this post', () => {
    expect(classify({ code: 100 })).toBe('rejected');
    expect(classify({})).toBe('rejected');
  });
});
