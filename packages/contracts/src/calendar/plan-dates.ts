// Plan dates are the brand's calendar days (YYYY-MM-DD). They are computed in UTC, which has no daylight
// saving change, so the arithmetic is the same for every brand.

export function addPlanDays(day: string, days: number): string {
  const date = new Date(`${day}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

// A week is seven calendar days, counting the start day.
export const PLAN_WEEK_LAST_OFFSET = 6;
export function planPeriodEnd(from: string): string {
  return addPlanDays(from, PLAN_WEEK_LAST_OFFSET);
}

// Monday is 0, Sunday is 6, matching the posting days in the settings.
export function weekdayOfPlanDay(day: string): number {
  return (new Date(`${day}T00:00:00Z`).getUTCDay() + 6) % 7;
}

// The days of a week that are posting days, in date order. Used for the preview in the popup.
export function postingDatesOf(input: { from: string; postingDays: readonly number[] }): string[] {
  const days: string[] = [];
  for (let offset = 0; offset <= PLAN_WEEK_LAST_OFFSET; offset += 1) {
    const day = addPlanDays(input.from, offset);
    if (input.postingDays.includes(weekdayOfPlanDay(day))) days.push(day);
  }
  return days;
}
