// Plan days are brand-local calendar dates (YYYY-MM-DD), so they are formatted in UTC to keep the date.
export function dayLabel(day: string): string {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

// "Friday, 18 December 2026": the form's preview spells the dates out in full.
export function longDayLabel(day: string): string {
  return new Intl.DateTimeFormat(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(
    new Date(`${day}T00:00:00Z`),
  );
}

// The Calendar opens on the plan's first day, so its drafts are in view.
export function calendarHref(from: string | null): string {
  return from ? `/calendar?from=${from}` : '/calendar';
}

// "Sat": the short weekday of a plan day.
export function shortWeekdayLabel(day: string): string {
  return new Intl.DateTimeFormat(undefined, { weekday: 'short', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
}

// "19": the day of the month of a plan day.
export function dayOfMonthLabel(day: string): string {
  return String(Number(day.slice(8, 10)));
}

// "9:00 AM" for a posting time in 24-hour form.
export function clockLabel(time: string): string {
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  return new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' }).format(
    new Date(Date.UTC(2027, 0, 1, hours, minutes)),
  );
}

// "Monday": the weekday name of a plan day.
export function weekdayLongLabel(day: string): string {
  return new Intl.DateTimeFormat(undefined, { weekday: 'long', timeZone: 'UTC' }).format(new Date(`${day}T00:00:00Z`));
}
