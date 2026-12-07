// Posts are planned on the brand's wall clock and stored in UTC.
export function toLocal(instant: Date, timeZone: string): { day: string; time: string } {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(instant);
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  return { day: `${part('year')}-${part('month')}-${part('day')}`, time: `${part('hour')}:${part('minute')}` };
}

const asUtc = (day: string, time: string) => Date.parse(`${day}T${time}:00Z`);

export function toUtc(day: string, time: string, timeZone: string): Date {
  const wanted = asUtc(day, time);
  const offsetAt = (instant: number) => {
    const local = toLocal(new Date(instant), timeZone);
    return asUtc(local.day, local.time) - instant;
  };
  // The second pass corrects the offset when the first guess lands across a clock change.
  return new Date(wanted - offsetAt(wanted - offsetAt(wanted)));
}

export function addDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}
