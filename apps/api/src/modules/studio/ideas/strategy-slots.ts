import { buildSchedule, planWeekOf, weekdayOf, type IdeaKind, type Pillar } from '@marketpilot/contracts';
import type { ActiveStrategy } from '@/modules/memory';

export interface PillarSlot {
  pillar: Pillar;
  // Today's schedule asks for this one; the others are alternatives.
  planned: boolean;
  // Today's schedule asks for this post as a carousel.
  carousel: boolean;
}

// Which pillar each of today's ideas belongs to (docs/CONTENT_STRATEGY.md): today's scheduled pieces
// first, then alternatives, a different pillar leading each day. Null when the strategy plans nothing
// of this kind, and ideas are then made as they are without a strategy.
export function pillarSlots(strategy: ActiveStrategy, kind: IdeaKind, day: string, count: number): PillarSlot[] | null {
  const offering = strategy.pillars.filter((p) => (kind === 'post' ? p.imagesPerWeek + p.carouselsPerMonth : p.reelsPerMonth) > 0);
  if (offering.length === 0) return null;
  const byKey = new Map(offering.map((pillar) => [pillar.key, pillar]));
  const schedule = buildSchedule(
    strategy.pillars.map((pillar) => ({ ...pillar, running: true })),
    strategy.postingDays,
    planWeekOf(day),
  );
  const slots: PillarSlot[] = schedule
    .filter((piece) => piece.day === weekdayOf(day) && (kind === 'post' ? piece.format !== 'reel' : piece.format === 'reel'))
    // A scheduled carousel comes once a week at most, so it is never the one cut off.
    .sort((a, b) => Number(b.format === 'carousel') - Number(a.format === 'carousel'))
    .flatMap((piece) => {
      const pillar = byKey.get(piece.pillarKey);
      return pillar ? [{ pillar, planned: true, carousel: piece.format === 'carousel' }] : [];
    })
    .slice(0, count);

  const start = Number(day.slice(8, 10)) % offering.length;
  const rotated = [...offering.slice(start), ...offering.slice(0, start)];
  const unused = rotated.filter((pillar) => !slots.some((slot) => slot.pillar.key === pillar.key));
  const fillers = [...unused, ...rotated.filter((pillar) => !unused.includes(pillar))];
  for (let i = 0; slots.length < count; i += 1) slots.push({ pillar: fillers[i % fillers.length]!, planned: false, carousel: false });
  return slots;
}
