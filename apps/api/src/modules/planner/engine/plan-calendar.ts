import { ErrorCode, type PlanPeriod } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { addCalendarDays } from '@/modules/calendar';

// Minutes between the posts of one day, so a busy day does not stack them on the same minute.
export const SLOT_GAP_MINUTES = 60;

export interface PlannedSlot {
  day: string;
  time: string;
}

const dayOf = (date: Date) => date.toISOString().slice(0, 10);

// Monday is 0, Sunday is 6, matching the planning settings.
export function weekdayOf(day: string): number {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
}

// The same day-of-month in the next month. Days past the end of a short month clamp to its last day.
export function addMonths(day: string, months: number): string {
  const [year, month, dayOfMonth] = day.split('-').map(Number) as [number, number, number];
  const firstOfTarget = new Date(Date.UTC(year, month - 1 + months, 1));
  const lastDay = new Date(Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth() + 1, 0)).getUTCDate();
  return dayOf(new Date(Date.UTC(firstOfTarget.getUTCFullYear(), firstOfTarget.getUTCMonth(), Math.min(dayOfMonth, lastDay))));
}

// A week is seven days from the start. A month runs up to the day before the same day next month.
export function periodEnd(period: PlanPeriod, from: string): string {
  return period === 'week' ? addCalendarDays(from, 6) : addCalendarDays(addMonths(from, 1), -1);
}

const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  return hours * 60 + minutes;
};
const clockOf = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

export interface PlanCalendarInput {
  period: PlanPeriod;
  from: string;
  postingDays: readonly number[];
  postsPerDay: number;
  time: string;
}

// The posting slots for a plan, in day order. The same function serves weekly and monthly plans;
// the period only changes how far the plan reaches. Times are the brand's wall clock; the
// calendar turns them into instants with the brand's time zone when each draft is saved.
export function planCalendar(input: PlanCalendarInput): { to: string; slots: PlannedSlot[] } {
  const to = periodEnd(input.period, input.from);
  const start = minutesOf(input.time);
  const offsets = Array.from({ length: input.postsPerDay }, (_, index) => start + index * SLOT_GAP_MINUTES);
  if (offsets.some((minutes) => minutes >= 24 * 60)) {
    throw new DomainError(ErrorCode.Validation, 'These posts do not fit in one day. Pick an earlier time or fewer posts a day', 400, {
      fields: { time: 'Too late for this many posts a day' },
    });
  }
  const slots: PlannedSlot[] = [];
  for (let day = input.from; day <= to; day = addCalendarDays(day, 1)) {
    if (!input.postingDays.includes(weekdayOf(day))) continue;
    for (const minutes of offsets) slots.push({ day, time: clockOf(minutes) });
  }
  return { to, slots };
}
