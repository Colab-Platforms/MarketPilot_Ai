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
