import type { IdeaOffering } from '@/modules/memory';
import { pickOfferings, type OfferingHistory } from './slot-picker';

const product = (id: string, extra: Partial<IdeaOffering> = {}): IdeaOffering => ({
  kind: 'product',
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

const none: OfferingHistory = { lastShown: new Map(), todayOther: new Set() };
const today = '2026-12-02';

describe('pickOfferings', () => {
  it('picks four different products', () => {
    const picked = pickOfferings(['a', 'b', 'c', 'd', 'e', 'f'].map((id) => product(id)), none, today, 4);
    expect(new Set(picked.map((p) => p.id)).size).toBe(4);
  });

  it('returns fewer when the catalogue is small, never repeating one', () => {
    const picked = pickOfferings([product('a'), product('b')], none, today, 4);
    expect(picked.map((p) => p.id).sort()).toEqual(['a', 'b']);
  });

  it('leaves out products that are out of stock', () => {
    const picked = pickOfferings([product('a', { inStock: false }), product('b')], none, today, 4);
    expect(picked.map((p) => p.id)).toEqual(['b']);
  });

  it('prefers products not shown recently over ones shown yesterday', () => {
    const history: OfferingHistory = { lastShown: new Map([['a', '2026-12-01']]), todayOther: new Set() };
    const picked = pickOfferings([product('a'), product('b')], history, today, 1);
    expect(picked[0]?.id).toBe('b');
  });

  it('puts a best seller ahead of an equally rested product', () => {
    const picked = pickOfferings([product('a'), product('b', { featured: true })], none, today, 1);
    expect(picked[0]?.id).toBe('b');
  });

  it('avoids the other batch of today while enough products remain', () => {
    const products = ['a', 'b', 'c', 'd', 'e', 'f', 'g', 'h'].map((id) => product(id));
    const history: OfferingHistory = { lastShown: new Map(), todayOther: new Set(['a', 'b', 'c', 'd']) };
    const picked = pickOfferings(products, history, today, 4);
    expect(picked.map((p) => p.id).sort()).toEqual(['e', 'f', 'g', 'h']);
  });

  it('gives services slots alongside products', () => {
    const picked = pickOfferings([product('a'), product('b', { kind: 'service' })], none, today, 4);
    expect(picked.map((p) => p.kind).sort()).toEqual(['product', 'service']);
  });

  it('reuses today’s other products when the catalogue is too small to avoid them', () => {
    const products = ['a', 'b', 'c', 'd', 'e'].map((id) => product(id));
    const history: OfferingHistory = { lastShown: new Map(), todayOther: new Set(['a', 'b', 'c', 'd']) };
    expect(pickOfferings(products, history, today, 4)).toHaveLength(4);
  });
});
