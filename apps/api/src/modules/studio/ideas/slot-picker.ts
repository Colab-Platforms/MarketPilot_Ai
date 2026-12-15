import { daysBetween } from '@marketpilot/contracts';
import type { IdeaOffering } from '@/modules/memory';

// Rotation: an offering that has not appeared for this long scores as high as one never shown.
const FRESH_AFTER_DAYS = 14;

export interface OfferingHistory {
  // Product or service id to the last day (YYYY-MM-DD) it appeared in any idea.
  lastShown: ReadonlyMap<string, string>;
  // Products and services already in today's other batch (posts for reels, reels for posts).
  todayOther: ReadonlySet<string>;
}

// A small, stable tie-breaker so equal offerings rotate by day instead of always in list order.
function jitter(id: string, today: string): number {
  let hash = 0;
  for (const char of `${id}${today}`) hash = (hash * 31 + char.charCodeAt(0)) | 0;
  return (Math.abs(hash) % 1000) / 10_000;
}

function score(offering: IdeaOffering, history: OfferingHistory, today: string): number {
  const last = history.lastShown.get(offering.id);
  const rest = last ? Math.min(daysBetween(last, today), FRESH_AFTER_DAYS) / FRESH_AFTER_DAYS : 1;
  return rest * 4 + (offering.featured ? 3 : 0) + (offering.hasPhotos ? 1 : 0) + jitter(offering.id, today);
}

// Which products and services get today's slots (rule 3: code decides, the model only writes).
// Out of stock products sit out. Today's other batch is avoided while enough others remain, so posts and
// reels cover different ones when the catalogue is big enough.
export function pickOfferings(
  offerings: readonly IdeaOffering[],
  history: OfferingHistory,
  today: string,
  count: number,
): IdeaOffering[] {
  const eligible = offerings.filter((p) => p.inStock);
  const fresh = eligible.filter((p) => !history.todayOther.has(p.id));
  const pool = fresh.length >= count ? fresh : eligible;
  return [...pool]
    .sort((a, b) => score(b, history, today) - score(a, history, today))
    .slice(0, count);
}
