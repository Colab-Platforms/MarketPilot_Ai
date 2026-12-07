import { toLocale, type Locale } from '@marketpilot/contracts';
import { useLocale } from 'next-intl';

// Indian digit grouping (12,34,567) in both languages; Hindi month and weekday names in hi.
const INTL_TAG: Record<Locale, string> = { en: 'en-IN', hi: 'hi-IN' };

export interface Formatters {
  number: (value: number) => string;
  percent: (value: number) => string;
  time: (date: Date) => string;
  weekdayDayMonth: (date: Date) => string;
  longDate: (date: Date) => string;
  shortDate: (date: Date) => string;
  weekdayShort: (date: Date) => string;
}

const cache = new Map<Locale, Formatters>();

export function formattersFor(locale: Locale): Formatters {
  const cached = cache.get(locale);
  if (cached) return cached;
  const tag = INTL_TAG[locale];
  const number = new Intl.NumberFormat(tag);
  const percent = new Intl.NumberFormat(tag, { style: 'percent', maximumFractionDigits: 1 });
  const time = new Intl.DateTimeFormat(tag, { hour: 'numeric', minute: '2-digit' });
  const weekdayDayMonth = new Intl.DateTimeFormat(tag, { weekday: 'short', day: 'numeric', month: 'short' });
  const longDate = new Intl.DateTimeFormat(tag, { weekday: 'long', day: 'numeric', month: 'long' });
  const shortDate = new Intl.DateTimeFormat(tag, { day: 'numeric', month: 'short' });
  const weekdayShort = new Intl.DateTimeFormat(tag, { weekday: 'short' });
  const formatters: Formatters = {
    number: (v) => number.format(v),
    percent: (v) => percent.format(v),
    time: (d) => time.format(d),
    weekdayDayMonth: (d) => weekdayDayMonth.format(d),
    longDate: (d) => longDate.format(d),
    shortDate: (d) => shortDate.format(d),
    weekdayShort: (d) => weekdayShort.format(d),
  };
  cache.set(locale, formatters);
  return formatters;
}

export const useFormatters = (): Formatters => formattersFor(toLocale(useLocale()));

// 0 when the date is today, 1 for tomorrow, and so on.
export function dayOffsetFrom(date: Date, now: Date): number {
  const startOfToday = new Date(now);
  startOfToday.setHours(0, 0, 0, 0);
  return Math.floor((date.getTime() - startOfToday.getTime()) / 86_400_000);
}

export type DayPart = 'morning' | 'afternoon' | 'evening';

export function dayPartOf(date: Date): DayPart {
  const hour = date.getHours();
  if (hour < 12) return 'morning';
  if (hour < 17) return 'afternoon';
  return 'evening';
}
