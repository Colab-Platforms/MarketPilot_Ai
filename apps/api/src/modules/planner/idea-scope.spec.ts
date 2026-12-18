import { ALL_PRODUCTS_SCOPE, scopeOf } from '@/modules/studio';

describe('scopeOf', () => {
  const a = '0190c8a2-0000-7000-8000-000000000001';
  const b = '0190c8a2-0000-7000-8000-000000000002';

  it('uses the brand-wide batch when no product is chosen', () => {
    expect(scopeOf([])).toBe(ALL_PRODUCTS_SCOPE);
  });

  it('gives the same key for the same products in any order', () => {
    expect(scopeOf([a, b])).toBe(scopeOf([b, a]));
  });

  it('gives a different key for a different selection', () => {
    expect(scopeOf([a])).not.toBe(scopeOf([a, b]));
    expect(scopeOf([a])).toMatch(/^products:/);
  });
});
