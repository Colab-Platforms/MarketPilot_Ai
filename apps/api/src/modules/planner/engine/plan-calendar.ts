import { ErrorCode, type PlanPeriod } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { addCalendarDays } from '@/modules/calendar';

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

export interface PlanCalendarInput {
  period: PlanPeriod;
  from: string;
  // The days the owner chose, as calendar dates. Saved plans from before dates were chosen use postingDays.
  postingDates?: readonly string[];
  // Monday is 0, Sunday is 6.
  postingDays?: readonly number[];
  postsPerDay: number;
  // One time for each post a day, as the owner chose them.
  times: readonly string[];
  // A day whose posts have their own times, instead of the plan's.
  dayTimes?: readonly { day: string; times: readonly string[] }[];
  // The brand's wall clock now. A post at or before it has passed and is not planned.
  notBefore?: { day: string; time: string };
}

// A slot has passed when it is on an earlier day, or on this day at or before the current time.
const hasPassed = (slot: PlannedSlot, now: { day: string; time: string }) =>
  slot.day < now.day || (slot.day === now.day && slot.time <= now.time);

// The posting slots for a plan, in day order. The same function serves weekly and monthly plans;
// the period only changes how far the plan reaches. Times are the brand's wall clock; the
// calendar turns them into instants with the brand's time zone when each draft is saved.
// Passed slots are left out and counted, never moved to another time. An empty result is for the
// caller to refuse: a plan with nothing to post cannot be made.
export function planCalendar(input: PlanCalendarInput): { to: string; slots: PlannedSlot[]; passed: number } {
  if (input.times.length !== input.postsPerDay) {
    throw new DomainError(ErrorCode.Validation, 'Give one time for each post a day', 400, { fields: { times: 'Give one time for each post a day' } });
  }
  const to = periodEnd(input.period, input.from);
  const planTimes = [...input.times].sort();
  const dayTimes = new Map((input.dayTimes ?? []).map((entry) => [entry.day, [...entry.times].sort()]));
  const chosenDates = input.postingDates ? new Set(input.postingDates) : null;
  const slots: PlannedSlot[] = [];
  let passed = 0;
  for (let day = input.from; day <= to; day = addCalendarDays(day, 1)) {
    const posting = chosenDates ? chosenDates.has(day) : (input.postingDays ?? []).includes(weekdayOf(day));
    if (!posting) continue;
    for (const time of dayTimes.get(day) ?? planTimes) {
      const slot = { day, time };
      if (input.notBefore && hasPassed(slot, input.notBefore)) {
        passed += 1;
        continue;
      }
      slots.push(slot);
    }
  }
  return { to, slots, passed };
}
