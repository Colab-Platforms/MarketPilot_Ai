import { PICTURE_P95_MS, draftingBudgetMs } from './drafting-budget';

const minutes = (ms: number) => Math.round(ms / 60_000);

describe('draftingBudgetMs', () => {
  it('grows with the number of pictures, in waves of the planned concurrency', () => {
    expect([1, 7, 14, 28].map((n) => minutes(draftingBudgetMs(n)))).toEqual([11, 26, 42, 77]);
  });

  it('two pictures take one wave; three take two', () => {
    expect(draftingBudgetMs(2)).toBe(draftingBudgetMs(1));
    expect(draftingBudgetMs(3)).toBeGreaterThan(draftingBudgetMs(2));
  });

  it('never exceeds three hours', () => {
    expect(draftingBudgetMs(1000)).toBe(3 * 60 * 60_000);
  });

  it('is never less than the base allowance, even with nothing to draw', () => {
    expect(draftingBudgetMs(0)).toBe(5 * 60_000);
  });

  it('uses the planning figure for a picture, which is meant to be replaced by measurement', () => {
    expect(PICTURE_P95_MS).toBe(4 * 60_000);
  });
});
