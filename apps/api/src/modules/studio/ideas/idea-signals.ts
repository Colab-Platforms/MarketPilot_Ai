import { currentSeasons, daysBetween, isPayWeek, upcomingOccasions } from '@marketpilot/contracts';
import type { IdeaSignal, ReelTrend } from '@/modules/ai';
import type { IdeaCompetitor } from '@/modules/memory';

const OCCASION_WINDOW_DAYS = 14;

function when(today: string, date: string): string {
  const days = daysBetween(today, date);
  if (days === 0) return 'today';
  if (days === 1) return 'tomorrow';
  return `in ${days} days (${date})`;
}

// Everything the ideas task may cite as a reason to post today, each with an id of ours so the
// answer can be checked (docs/DAILY_IDEAS.md step 5).
export function buildSignals(input: {
  today: string;
  trends: readonly ReelTrend[];
  competitors: readonly IdeaCompetitor[];
}): IdeaSignal[] {
  const { today } = input;
  const trends: IdeaSignal[] = input.trends.map((t, i) => ({
    id: `trend-${i + 1}`,
    type: 'trend',
    text: `${t.name} (${t.kind}): ${t.detail}`,
  }));
  const occasions: IdeaSignal[] = upcomingOccasions(today, OCCASION_WINDOW_DAYS).map((o) => ({
    id: `occasion-${o.id}`,
    type: 'occasion',
    text: `${o.name} is ${when(today, o.date)}. ${o.note}`,
  }));
  const seasons: IdeaSignal[] = [
    ...currentSeasons(today).map((s) => ({ id: `season-${s.id}`, type: 'season' as const, text: `${s.name}. ${s.note}` })),
    ...(isPayWeek(today)
      ? [{ id: 'season-pay-week', type: 'season' as const, text: 'Salary week: people have just been paid and buy more.' }]
      : []),
  ];
  const competitors: IdeaSignal[] = input.competitors.map((c) => ({
    id: `competitor-${c.id}`,
    type: 'competitor',
    text: [
      c.name,
      c.positioning ? `positioning: ${c.positioning}` : null,
      c.priceRange ? `prices: ${c.priceRange}` : null,
      c.offerings.length > 0 ? `sells: ${c.offerings.join(', ')}` : null,
    ]
      .filter(Boolean)
      .join('; '),
  }));
  return [...occasions, ...trends, ...seasons, ...competitors];
}
