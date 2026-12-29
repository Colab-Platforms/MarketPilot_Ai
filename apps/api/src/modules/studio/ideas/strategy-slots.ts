import { buildSchedule, planWeekOf, weekdayOf, type IdeaKind, type Pillar } from '@marketpilot/contracts';
import type { ActiveStrategy } from '@/modules/memory';

export interface PillarSlot {
  pillar: Pillar;
  // Today's schedule asks for this one; the others are alternatives.
  planned: boolean;
}

// Which pillar each of today's ideas belongs to (docs/CONTENT_STRATEGY.md): today's scheduled pieces
// first, then alternatives, a different pillar leading each day. Null when the strategy plans nothing
// of this kind, and ideas are then made as they are without a strategy.
export function pillarSlots(strategy: ActiveStrategy, kind: IdeaKind, day: string, count: number): PillarSlot[] | null {
  const format = kind === 'post' ? 'image' : 'reel';
  const offering = strategy.pillars.filter((p) => (format === 'image' ? p.imagesPerWeek : p.reelsPerMonth) > 0);
  if (offering.length === 0) return null;
  const byKey = new Map(offering.map((pillar) => [pillar.key, pillar]));
  const schedule = buildSchedule(
    strategy.pillars.map((pillar) => ({ ...pillar, running: true })),
    strategy.postingDays,
    planWeekOf(day),
  );
  const slots: PillarSlot[] = schedule
    .filter((piece) => piece.day === weekdayOf(day) && piece.format === format)
    .flatMap((piece) => {
      const pillar = byKey.get(piece.pillarKey);
      return pillar ? [{ pillar, planned: true }] : [];
    })
    .slice(0, count);

  const start = Number(day.slice(8, 10)) % offering.length;
  const rotated = [...offering.slice(start), ...offering.slice(0, start)];
  const unused = rotated.filter((pillar) => !slots.some((slot) => slot.pillar.key === pillar.key));
  const fillers = [...unused, ...rotated.filter((pillar) => !unused.includes(pillar))];
  for (let i = 0; slots.length < count; i += 1) slots.push({ pillar: fillers[i % fillers.length]!, planned: false });
  return slots;
}
