import type { IdeaProduct } from '@/modules/memory';
import { pickProducts, type ProductHistory } from './slot-picker';

const product = (id: string, extra: Partial<IdeaProduct> = {}): IdeaProduct => ({
  id,
  name: id,
  category: null,
  description: null,
  price: null,
  featured: false,
  inStock: true,
  hasPhotos: false,
  ...extra,
});

const none: ProductHistory = { lastShown: new Map(), todayOther: new Set() };
const today = '2026-12-02';

describe('pickProducts', () => {
  it('picks four different products', () => {
    const picked = pickProducts(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => product(id)), none, today, 4);
    expect(new Set(picked.map((p) => p.id)).size).toBe(4);
  });

  it('returns fewer when the catalogue is small, never repeating one', () => {
    const picked = pickProducts([product('a'), product('b')], none, today, 4);
    expect(picked.map((p) => p.id).sort()).toEqual(['a', 'b']);
  });

  it('leaves out products that are out of stock', () => {
    const picked = pickProducts([product('a', { inStock: false }), product('b')], none, today, 4);
    expect(picked.map((p) => p.id)).toEqual(['b']);
  });

  it('prefers products not shown recently over ones shown yesterday', () => {
    const history: ProductHistory = { lastShown: new Map([['a', '2026-12-01']]), todayOther: new Set() };
    const picked = pickProducts([product('a'), product('b')], history, today, 1);
    expect(picked[0]?.id).toBe('b');
  });

  it('puts a best seller ahead of an equally rested product', () => {
    const picked = pickProducts([product('a'), product('b', { featured: true })], none, today, 1);
    expect(picked[0]?.id).toBe('b');
  });

  it('avoids the other batch of today while enough products remain', () => {
    const products = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => product(id));
    const history: ProductHistory = { lastShown: new Map(), todayOther: new Set(['a', 'b', 'c', 'd']) };
    const picked = pickProducts(products, history, today, 4);
    expect(picked.map((p) => p.id).sort()).toEqual(['e', 'f', 'g', 'h']);
  });

  it('reuses today’s other products when the catalogue is too small to avoid them', () => {
    const products = ['a', 'b', 'c', 'd', 'e'].map((id) => product(id));
    const history: ProductHistory = { lastShown: new Map(), todayOther: new Set(['a', 'b', 'c', 'd']) };
    expect(pickProducts(products, history, today, 4)).toHaveLength(4);
  });
});
