import { PLANNED_IMAGE_CONCURRENCY } from '@/modules/studio';

const SECOND_MS = 1000;
const MINUTE_MS = 60 * SECOND_MS;

// The time a plan needs grows with its pictures. Pictures run `PLANNED_IMAGE_CONCURRENCY` at a time,
// and the plan waits for each wave. These are planning figures, to be replaced by measured values:
// PICTURE_P95_MS should come from studio_generation.started_at and finished_at.
export const PICTURE_P95_MS = 4 * MINUTE_MS;
const POLL_MS = 5 * SECOND_MS;
const MARGIN_MS = 1 * MINUTE_MS;
const CAPTION_TAIL_MS = 1 * MINUTE_MS;
const BASE_MS = 5 * MINUTE_MS;
const CAP_MS = 3 * 60 * MINUTE_MS;

// How long a confirmed plan may take to draft its pictures, measured from confirmation.
// Pictures: 1 → 11 min, 7 → 26 min, 14 → 42 min, 28 → 77 min.
export function draftingBudgetMs(pictures: number, concurrency = PLANNED_IMAGE_CONCURRENCY): number {
  if (pictures <= 0) return BASE_MS;
  const waves = Math.ceil(pictures / concurrency);
  return Math.min(CAP_MS, BASE_MS + waves * (PICTURE_P95_MS + POLL_MS + MARGIN_MS) + CAPTION_TAIL_MS);
}
