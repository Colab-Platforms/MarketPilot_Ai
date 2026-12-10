import { toLocale, type Locale } from '@marketpilot/contracts';
import { useLocale } from 'next-intl';

// Calendar days are plain YYYY-MM-DD strings in the brand's time zone; UTC maths keeps them stable.
const asDate = (day: string) => new Date(`${day}T00:00:00Z`);
const asDay = (date: Date) => date.toISOString().slice(0, 10);

export function addDays(day: string, days: number): string {
  const date = asDate(day);
  date.setUTCDate(date.getUTCDate() + days);
  return asDay(date);
}

export function addMonths(day: string, months: number): string {
  const date = asDate(day);
  return asDay(new Date(Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + months, 1)));
}

export const mondayOf = (day: string): string => addDays(day, -((asDate(day).getUTCDay() + 6) % 7));

export const daysFrom = (start: string, count: number): string[] =>
  Array.from({ length: count }, (_, i) => addDays(start, i));

// Whole weeks covering the month of `day`.
export function monthGrid(day: string): string[] {
  const first = `${day.slice(0, 7)}-01`;
  const start = mondayOf(first);
  const end = addDays(mondayOf(addDays(addMonths(first, 1), -1)), 6);
  const count = (asDate(end).getTime() - asDate(start).getTime()) / 86_400_000 + 1;
  return daysFrom(start, count);
}

export interface DayFormat {
  monthLabel: (day: string) => string;
  shortDay: (day: string) => string;
  longDay: (day: string) => string;
  weekRange: (monday: string) => string;
  dayRange: (from: string, to: string) => string;
  timeLabel: (time: string) => string;
  weekdayNames: string[];
}

const INTL_TAG: Record<Locale, string> = { en: 'en-IN', hi: 'hi-IN' };
const cache = new Map<Locale, DayFormat>();

export function dayFormatFor(locale: Locale): DayFormat {
  const cached = cache.get(locale);
  if (cached) return cached;
  const tag = INTL_TAG[locale];
  const format = (options: Intl.DateTimeFormatOptions) => {
    const formatter = new Intl.DateTimeFormat(tag, { timeZone: 'UTC', ...options });
    return (day: string) => formatter.format(asDate(day));
  };
  const monthShort = format({ month: 'short' });
  const dayMonth = format({ day: 'numeric', month: 'short' });
  const weekday = format({ weekday: 'short' });
  const clock = new Intl.DateTimeFormat(tag, { timeZone: 'UTC', hour: 'numeric', minute: '2-digit' });
  const result: DayFormat = {
    monthLabel: format({ month: 'long', year: 'numeric' }),
    shortDay: format({ weekday: 'short', day: 'numeric', month: 'short' }),
    longDay: format({ weekday: 'long', day: 'numeric', month: 'long' }),
    weekRange: (monday) => {
      const sunday = addDays(monday, 6);
      const start = monday.slice(5, 7) === sunday.slice(5, 7) ? '' : ` ${monthShort(monday)}`;
      return `${Number(monday.slice(8))}${start}–${Number(sunday.slice(8))} ${monthShort(sunday)}`;
    },
    dayRange: (from, to) =>
      from === to ? dayMonth(from) : `${Number(from.slice(8))}${from.slice(5, 7) === to.slice(5, 7) ? '' : ` ${monthShort(from)}`}–${dayMonth(to)}`,
    timeLabel: (time) => clock.format(new Date(`1970-01-01T${time}:00Z`)),
    // 2024-01-01 was a Monday.
    weekdayNames: daysFrom('2024-01-01', 7).map(weekday),
  };
  cache.set(locale, result);
  return result;
}

export const useDayFormat = (): DayFormat => dayFormatFor(toLocale(useLocale()));

// Only for the first render, before the calendar says what day it is for the brand.
export const guessToday = (): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
