// Static illustrative numbers until organic analytics (M9) report real ones. Deterministic, so the
// server and client render the same charts. Every card that shows them carries a "Sample" badge.

export type Period = 7 | 30 | 90;
export type ChannelFilter = 'all' | 'instagram' | 'facebook';
export type MetricKey = 'reach' | 'interactions' | 'followers';
export type KpiKey = MetricKey | 'taps';

export const DATA_DAYS = 30;

const wave = (i: number, seed: number) =>
  0.6 + 0.22 * Math.sin(i * 0.5 + seed) + 0.1 * Math.sin(i * 1.7 + seed * 2) + i * 0.006;

const series = (base: number, seed: number) => Array.from({ length: DATA_DAYS }, (_, i) => Math.round(base * wave(i, seed)));

export const SERIES: Record<MetricKey, number[]> = {
  reach: series(560, 1.1),
  interactions: series(48, 2.3),
  followers: series(6, 3.7),
};

// Change against the period of the same length before it, as a fraction.
export const KPI_CHANGE: Record<KpiKey, number> = { reach: 0.18, interactions: 0.09, followers: 0.24, taps: 0.04 };

export const TAP_RATE = 0.022;

export interface SamplePost {
  id: string;
  title: string;
  format: 'reel' | 'image' | 'carousel';
  date: string;
  reach: number;
  saves: number;
  taps: number;
  tone: string;
}

export const POSTS: SamplePost[] = [
  { id: 'p1', title: 'Before and after: a customer favourite', format: 'reel', date: '24 Nov', reach: 8420, saves: 212, taps: 64, tone: 'bg-tile-navy' },
  { id: 'p2', title: 'Happy Diwali from all of us', format: 'image', date: '8 Nov', reach: 7180, saves: 96, taps: 51, tone: 'bg-highlight-subtle' },
  { id: 'p3', title: '3 habits for a healthier gut', format: 'carousel', date: '19 Nov', reach: 5360, saves: 188, taps: 29, tone: 'bg-success-subtle' },
  { id: 'p4', title: 'Weekend offer: 20% off first visit', format: 'image', date: '28 Nov', reach: 3910, saves: 41, taps: 18, tone: 'bg-accent-subtle' },
];

export const CHANNEL_SPLIT = [
  { id: 'reach', instagram: 11200, facebook: 3900 },
  { id: 'interactions', instagram: 1180, facebook: 340 },
  { id: 'followers', instagram: 142, facebook: 38 },
  { id: 'taps', instagram: 275, facebook: 55 },
] as const;

export const IMPACT = { made: 12, posted: 10, missed: 0, hoursSaved: 5, drafts: 3, days: 30 };

export const DAY_KEYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'] as const;
export const SLOT_KEYS = ['morning', 'midmorning', 'noon', 'afternoon', 'evening', 'night'] as const;

// Share of followers online, 0 to 1, one row per time slot and one column per weekday.
export const ONLINE: number[][] = [
  [0.22, 0.25, 0.2, 0.26, 0.22, 0.3, 0.34],
  [0.3, 0.34, 0.32, 0.36, 0.3, 0.4, 0.42],
  [0.4, 0.44, 0.42, 0.45, 0.4, 0.5, 0.5],
  [0.46, 0.52, 0.48, 0.54, 0.46, 0.58, 0.55],
  [0.78, 1, 0.82, 0.96, 0.7, 0.8, 0.66],
  [0.6, 0.7, 0.62, 0.7, 0.56, 0.62, 0.5],
];
export const BEST_CELL = { row: 4, column: 1 };

export const TYPE_REACH = [
  { id: 'reel', value: 4300 },
  { id: 'carousel', value: 2100 },
  { id: 'image', value: 1390 },
] as const;

export const TOPICS = [
  { id: 'tips', percent: 39 },
  { id: 'offers', percent: 27 },
  { id: 'festivals', percent: 21 },
  { id: 'behind', percent: 13 },
] as const;

export const LANGUAGES = [
  { id: 'mixed', comments: 14 },
  { id: 'english', comments: 10 },
  { id: 'hindi', comments: 9 },
] as const;

export const FUNNEL = [
  { id: 'seen', value: 24800 },
  { id: 'engaged', value: 2900 },
  { id: 'visited', value: 940 },
  { id: 'tapped', value: 214 },
] as const;

export const CITIES = [
  { name: 'Pune', percent: 31 },
  { name: 'Mumbai', percent: 18 },
  { name: 'Nashik', percent: 9 },
  { name: 'Nagpur', percent: 6 },
] as const;

export const AGES = [
  { label: '18–24', percent: 22 },
  { label: '25–34', percent: 41 },
  { label: '35–44', percent: 24 },
  { label: '45+', percent: 13 },
] as const;

export const WOMEN_PERCENT = 58;
