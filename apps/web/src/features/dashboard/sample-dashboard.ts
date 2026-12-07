import type { DataPoint } from '@marketpilot/ui';
import type { DashboardData, DashboardRange, Kpi } from './dashboard-types';
import type { Formatters } from './format';

export type SampleText = (
  key:
    | 'u1Title' | 'u2Title' | 'u3Title' | 'u4Title'
    | 'a1Title' | 'a1Caption' | 'a1Headline'
    | 'a2Title' | 'a2Caption' | 'a2Headline'
    | 'a3Title' | 'a3Caption' | 'a3Headline'
    | 't1Caption' | 't2Caption' | 't3Caption' | 't4Caption',
) => string;

// Illustrative numbers shown until a channel is connected and organic analytics (M9) report real
// ones. Every surface that renders them carries a "Sample" label (DESIGN.md: honest numbers).

const DAYS: Record<DashboardRange, number> = { '7d': 7, '30d': 30, '90d': 90 };
const DAY_MS = 86_400_000;

// Deterministic so server and client renders agree and the charts do not jump on refetch.
function wave(i: number, seed: number): number {
  return 0.55 + 0.25 * Math.sin(i * 0.45 + seed) + 0.12 * Math.sin(i * 1.7 + seed * 2) + i * 0.004;
}

function series(length: number, base: number, seed: number): number[] {
  return Array.from({ length }, (_, i) => Math.round(base * wave(i, seed)));
}

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);

function kpi(id: Kpi['id'], days: number, base: number, seed: number): Kpi {
  const both = series(days * 2, base, seed);
  const previous = both.slice(0, days);
  const current = both.slice(days);
  const prevTotal = sum(previous);
  return {
    id,
    value: sum(current),
    delta: prevTotal > 0 ? (sum(current) - prevTotal) / prevTotal : 0,
    trend: current,
  };
}

function reachSeries(days: number, today: Date, format: Formatters): DataPoint[] {
  const values = series(days * 2, 1800, 1).slice(days);
  return values.map((value, i) => ({
    label: format.shortDate(new Date(today.getTime() - (days - 1 - i) * DAY_MS)),
    value,
  }));
}

function inDays(today: Date, days: number, hour: number): Date {
  const date = new Date(today.getTime() + days * DAY_MS);
  date.setHours(hour, 0, 0, 0);
  return date;
}

export function sampleDashboard(range: DashboardRange, text: SampleText, format: Formatters, today = new Date()): DashboardData {
  const days = DAYS[range];
  const reach = kpi('reach', days, 1800, 1);
  const postsPerDay = 0.6;

  return {
    isSample: true,
    kpis: [
      reach,
      kpi('interactions', days, 140, 2),
      kpi('followers', days, 18, 3),
      {
        ...kpi('posts', days, postsPerDay * 10, 4),
        value: Math.round(days * postsPerDay),
      },
    ],
    reach: reachSeries(days, today, format),
    bestDays: [
      { label: 'Mon', value: 210 },
      { label: 'Tue', value: 245 },
      { label: 'Wed', value: 232 },
      { label: 'Thu', value: 268 },
      { label: 'Fri', value: 318 },
      { label: 'Sat', value: 402 },
      { label: 'Sun', value: 356 },
    ],
    channels: [
      { channel: 'instagram', reach: Math.round(reach.value * 0.62), posts: Math.round(days * 0.35) },
      { channel: 'facebook', reach: Math.round(reach.value * 0.29), posts: Math.round(days * 0.2) },
      { channel: 'whatsapp', reach: Math.round(reach.value * 0.09), posts: Math.round(days * 0.05) },
    ],
    upNext: [
      { id: 'u1', title: text('u1Title'), channel: 'instagram', format: 'Reel', scheduledFor: inDays(today, 0, 18) },
      { id: 'u2', title: text('u2Title'), channel: 'facebook', format: 'Image', scheduledFor: inDays(today, 1, 11) },
      { id: 'u3', title: text('u3Title'), channel: 'instagram', format: 'Carousel', scheduledFor: inDays(today, 2, 19) },
      { id: 'u4', title: text('u4Title'), channel: 'whatsapp', format: 'Text', scheduledFor: inDays(today, 3, 10) },
    ],
    approvals: [
      {
        id: 'a1',
        title: text('a1Title'),
        caption: text('a1Caption'),
        headline: text('a1Headline'),
        channel: 'instagram',
        format: 'Image',
        shape: 'portrait',
        proposedFor: inDays(today, 2, 12),
      },
      {
        id: 'a2',
        title: text('a2Title'),
        caption: text('a2Caption'),
        headline: text('a2Headline'),
        channel: 'facebook',
        format: 'Image',
        shape: 'landscape',
        proposedFor: inDays(today, 4, 18),
      },
      {
        id: 'a3',
        title: text('a3Title'),
        caption: text('a3Caption'),
        headline: text('a3Headline'),
        channel: 'instagram',
        format: 'Carousel',
        shape: 'square',
        proposedFor: inDays(today, 5, 17),
      },
    ],
    topPosts: [
      { id: 't1', caption: text('t1Caption'), channel: 'instagram', format: 'Reel', reach: 8420, engagementRate: 0.072 },
      { id: 't2', caption: text('t2Caption'), channel: 'instagram', format: 'Image', reach: 5310, engagementRate: 0.054 },
      { id: 't3', caption: text('t3Caption'), channel: 'facebook', format: 'Carousel', reach: 3980, engagementRate: 0.041 },
      { id: 't4', caption: text('t4Caption'), channel: 'facebook', format: 'Text', reach: 2210, engagementRate: 0.023 },
    ],
  };
}
