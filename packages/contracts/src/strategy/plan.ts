// The arithmetic of a content strategy (docs/CONTENT_STRATEGY.md), shared so the screen shows the
// same schedule and credit estimate the server works with.

// Approximate credits, from docs/PRICING_COSTS.md: one picture, and one product reel.
export const IMAGE_CREDITS = 1;
export const REEL_CREDITS = 32;
export const WEEKS_PER_MONTH = 4.3;

export type PieceFormat = 'image' | 'reel';

// Pictures are planned by the week and reels by the month: one reel a week already costs more than
// some plans allow, so weekly whole numbers would be too coarse.
export interface PlannedCounts {
  key: string;
  imagesPerWeek: number;
  reelsPerMonth: number;
  // False when switched off by the owner or waiting for something only they can give.
  running: boolean;
}

export interface ScheduledPiece {
  // 1 is Monday, 7 is Sunday.
  day: number;
  pillarKey: string;
  format: PieceFormat;
}

export const SCHEDULE_WEEKS = 4;

export function estimateMonthlyCredits(pillars: readonly PlannedCounts[]): number {
  const running = pillars.filter((pillar) => pillar.running);
  const images = running.reduce((sum, pillar) => sum + pillar.imagesPerWeek, 0) * WEEKS_PER_MONTH;
  const reels = running.reduce((sum, pillar) => sum + pillar.reelsPerMonth, 0);
  return Math.round(images * IMAGE_CREDITS + reels * REEL_CREDITS);
}

// One week of the plan (0 to 3). Its pieces are spread over the posting days, taking one from each
// pillar in turn so the same pillar does not fill consecutive days.
export function buildSchedule(pillars: readonly PlannedCounts[], postingDays: readonly number[], week: number): ScheduledPiece[] {
  const days = [...new Set(postingDays)].sort((a, b) => a - b);
  if (days.length === 0) return [];
  const running = pillars.filter((pillar) => pillar.running);
  const reels = running
    .flatMap((pillar) => Array.from({ length: pillar.reelsPerMonth }, () => pillar.key))
    .filter((_, index) => index % SCHEDULE_WEEKS === week % SCHEDULE_WEEKS);
  const queues = running.map((pillar) => [
    ...reels.filter((key) => key === pillar.key).map((pillarKey) => ({ pillarKey, format: 'reel' as const })),
    ...Array.from({ length: pillar.imagesPerWeek }, () => ({ pillarKey: pillar.key, format: 'image' as const })),
  ]);
  const pieces: Omit<ScheduledPiece, 'day'>[] = [];
  while (queues.some((queue) => queue.length > 0)) {
    for (const queue of queues) {
      const piece = queue.shift();
      if (piece) pieces.push(piece);
    }
  }
  return pieces
    .map((piece, index) => ({
      ...piece,
      day: days[pieces.length <= days.length ? Math.floor((index * days.length) / pieces.length) : index % days.length]!,
    }))
    .sort((a, b) => a.day - b.day);
}

// Which week of the plan a YYYY-MM-DD date falls in.
export function planWeekOf(day: string): number {
  return Math.floor((Number(day.slice(8, 10)) - 1) / 7) % SCHEDULE_WEEKS;
}

// 1 (Monday) to 7 (Sunday) for a YYYY-MM-DD date.
export function weekdayOf(day: string): number {
  return ((new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7) + 1;
}
