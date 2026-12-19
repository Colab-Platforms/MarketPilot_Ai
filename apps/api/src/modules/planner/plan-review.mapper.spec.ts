import { toReview, type ReviewSource } from './plan-review.mapper';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';
const names = new Map([[A, 'Sneakers'], [B, 'T-shirts']]);

function plan(productId: string | null): ReviewSource {
  return {
    id: '33333333-3333-4333-8333-333333333333',
    version: 1,
    status: 'review',
    period: 'week',
    fromDay: '2027-01-04',
    toDay: '2027-01-10',
    config: { format: 'image', period: 'week', postsPerDay: 1, postingDates: ['2027-01-04'], times: ['09:00'], productIds: [], platforms: ['instagram'] },
    message: null,
    items: [{ id: 'i1', position: 0, day: '2027-01-04', time: '09:00', format: 'image', ideaId: 'd1', productId, platforms: ['instagram'], status: 'proposed', message: null }],
  };
}

describe('toReview: the product of each post', () => {
  it('shows the post’s own product, and does not flag a post whose idea was made for it', () => {
    const review = toReview(plan(A), [{ id: 'd1', title: 'Run', hook: 'Hook', productId: A }], names);
    expect(review.items[0]!.productName).toBe('Sneakers');
    expect(review.items[0]!.needsRegenerate).toBe(false);
  });

  it('flags a post whose product was changed after its idea was made', () => {
    const review = toReview(plan(B), [{ id: 'd1', title: 'Run', hook: 'Hook', productId: A }], names);
    expect(review.items[0]!.productId).toBe(B);
    expect(review.items[0]!.productName).toBe('T-shirts');
    expect(review.items[0]!.needsRegenerate).toBe(true);
  });

  it('a brand post with no product is not flagged when its idea has none either', () => {
    const review = toReview(plan(null), [{ id: 'd1', title: 'Run', hook: 'Hook', productId: null }], names);
    expect(review.items[0]!.productName).toBeNull();
    expect(review.items[0]!.needsRegenerate).toBe(false);
  });
});
