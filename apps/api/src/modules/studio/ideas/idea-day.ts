// Every brand is in India for now, so "today" is the IST date (docs/DAILY_IDEAS.md).
export const IDEAS_TIME_ZONE = 'Asia/Kolkata';

const dayFormat = new Intl.DateTimeFormat('en-CA', {
  timeZone: IDEAS_TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});
const hourFormat = new Intl.DateTimeFormat('en-GB', { timeZone: IDEAS_TIME_ZONE, hour: '2-digit', hourCycle: 'h23' });

// YYYY-MM-DD in the brand's time zone.
export const localDay = (now = new Date()): string => dayFormat.format(now);

export const localHour = (now = new Date()): number => Number(hourFormat.format(now));

// A day as stored in a DATE column, and back.
export const dayAsDate = (day: string): Date => new Date(`${day}T00:00:00Z`);
export const dateAsDay = (date: Date): string => date.toISOString().slice(0, 10);

export function daysAgo(day: string, days: number): string {
  const date = dayAsDate(day);
  date.setUTCDate(date.getUTCDate() - days);
  return dateAsDay(date);
}

export function daysAhead(day: string, days: number): string {
  const date = dayAsDate(day);
  date.setUTCDate(date.getUTCDate() + days);
  return dateAsDay(date);
}
