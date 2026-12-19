import { costOf } from './cost-estimate';

describe('costOf', () => {
  it('uses the reported cost when there is one', () => {
    expect(costOf({ model: 'anthropic/claude-sonnet-5.5', promptTokens: 1000, completionTokens: 100, costUsd: 0.0034 })).toBe(0.0034);
  });

  it('estimates a missing cost from tokens', () => {
    const haiku = costOf({ model: 'anthropic/claude-haiku-5.5', promptTokens: 1_000_000, completionTokens: 0, costUsd: null });
    expect(haiku).toBeCloseTo(0.1);
  });

  it('prices an unknown model like the dearest one', () => {
    expect(costOf({ model: 'mystery/model', promptTokens: 0, completionTokens: 1_000_000, costUsd: null })).toBeCloseTo(10);
  });
});
