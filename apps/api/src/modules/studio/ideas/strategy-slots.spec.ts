import type { Pillar } from '@marketpilot/contracts';
import type { ActiveStrategy } from '@/modules/memory';
import { pillarSlots } from './strategy-slots';

const pillar = (key: string, imagesPerWeek: number, reelsPerMonth = 0): Pillar => ({
  key,
  name: key,
  type: 'educational',
  themes: [],
  usesProduct: reelsPerMonth > 0,
  needs: [],
  messaging: '',
  creativeDirection: '',
  why: '',
  imagesPerWeek,
  reelsPerMonth,
  active: true,
  missing: [],
});

const strategy: ActiveStrategy = {
  version: 1,
  pillars: [pillar('education', 1), pillar('product', 1, 2), pillar('lifestyle', 1)],
  postingDays: [1, 3, 5],
  messaging: { voice: '', storytelling: '', callToAction: '' },
  creativeDirection: '',
  reviews: '',
};

// 2026-12-28 is a Monday.
const MONDAY = '2026-12-28';
const TUESDAY = '2026-12-29';

describe('pillar slots for today’s ideas', () => {
  it('puts the scheduled piece first and fills the rest with other pillars', () => {
    const slots = pillarSlots(strategy, 'post', MONDAY, 4)!;
    expect(slots).toHaveLength(4);
    expect(slots[0]!.planned).toBe(true);
    expect(new Set(slots.slice(0, 3).map((s) => s.pillar.key)).size).toBe(3);
  });

  it('plans nothing on a day that is not a posting day, but still offers ideas', () => {
    const slots = pillarSlots(strategy, 'post', TUESDAY, 4)!;
    expect(slots.every((s) => !s.planned)).toBe(true);
  });

  it('offers reels only from pillars that plan reels', () => {
    expect(pillarSlots(strategy, 'reel', MONDAY, 4)!.every((s) => s.pillar.key === 'product')).toBe(true);
  });

  it('leaves a kind the strategy never plans to the usual ideas', () => {
    expect(pillarSlots({ ...strategy, pillars: [pillar('education', 1)] }, 'reel', MONDAY, 4)).toBeNull();
  });
});
