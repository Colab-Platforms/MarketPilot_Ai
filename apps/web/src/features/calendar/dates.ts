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

const format = (options: Intl.DateTimeFormatOptions) => {
  const formatter = new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', ...options });
  return (day: string) => formatter.format(asDate(day));
};

export const monthLabel = format({ month: 'long', year: 'numeric' });
export const shortDay = format({ weekday: 'short', day: 'numeric', month: 'short' });
const monthShort = format({ month: 'short' });
export const weekRange = (monday: string): string => {
  const sunday = addDays(monday, 6);
  const start = monday.slice(5, 7) === sunday.slice(5, 7) ? '' : ` ${monthShort(monday)}`;
  return `${Number(monday.slice(8))}${start}–${Number(sunday.slice(8))} ${monthShort(sunday)}`;
};
export const longDay = format({ weekday: 'long', day: 'numeric', month: 'long' });

export function timeLabel(time: string): string {
  const [hour = 0, minute = 0] = time.split(':').map(Number);
  return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'am' : 'pm'}`;
}

// Only for the first render, before the calendar says what day it is for the brand.
export const guessToday = (): string =>
  new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
