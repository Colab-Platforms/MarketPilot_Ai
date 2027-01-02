import type { PostFormat, TrackedAccount } from '@marketpilot/contracts';

const DAY_MS = 86_400_000;
const IST_OFFSET_MS = 5.5 * 3_600_000;
const FIRST_SLOT_HOUR = 6;
const SLOT_HOURS = 3;
export const SLOTS_PER_DAY = 6;

export interface StatPost {
  format: PostFormat;
  postedAt: Date;
  likes: number | null;
  comments: number | null;
}

export interface StatSnapshot {
  day: Date;
  followers: number;
}

type Stats = Pick<
  TrackedAccount,
  'followers' | 'followersGained' | 'posts' | 'postsPerWeek' | 'averageLikes' | 'averageComments' | 'engagementRate' | 'formats'
>;

const round = (value: number, places = 1) => Math.round(value * 10 ** places) / 10 ** places;
const average = (values: number[]) => (values.length ? values.reduce((a, b) => a + b, 0) / values.length : null);
const present = (values: (number | null)[]) => values.filter((v): v is number => v !== null);

export const windowStart = (now: Date, days: number) => new Date(now.getTime() - days * DAY_MS);

// `posts` and `snapshots` are already limited to the window; snapshots are oldest first.
export function accountStats(posts: StatPost[], snapshots: StatSnapshot[], days: number): Stats {
  const followers = snapshots.at(-1)?.followers ?? null;
  const first = snapshots[0];
  // A hidden like count would drag the average down, so such posts are left out of it.
  const likes = average(present(posts.map((p) => p.likes)));
  const comments = average(present(posts.map((p) => p.comments)));
  const count = (format: PostFormat) => posts.filter((p) => p.format === format).length;
  return {
    followers,
    followersGained: first && followers !== null && snapshots.length > 1 ? followers - first.followers : null,
    posts: posts.length,
    postsPerWeek: round((posts.length / days) * 7),
    averageLikes: likes === null ? null : Math.round(likes),
    averageComments: comments === null ? null : Math.round(comments),
    engagementRate: likes === null || !followers ? null : round(((likes + (comments ?? 0)) / followers) * 100, 2),
    formats: { reel: count('reel'), carousel: count('carousel'), image: count('image') },
  };
}

// Posts between midnight and 6 am fall outside the slots and are not counted.
export function postingGrid(dates: Date[]): number[][] {
  const grid = Array.from({ length: 7 }, () => Array<number>(SLOTS_PER_DAY).fill(0));
  for (const date of dates) {
    const local = new Date(date.getTime() + IST_OFFSET_MS);
    const slot = Math.floor((local.getUTCHours() - FIRST_SLOT_HOUR) / SLOT_HOURS);
    if (slot < 0) continue;
    const weekday = (local.getUTCDay() + 6) % 7;
    const row = grid[weekday];
    if (row) row[slot] = (row[slot] ?? 0) + 1;
  }
  return grid;
}
