import { addPlanDays, planPeriodEnd, postingDatesOf, weekdayOfPlanDay, plannerSchema } from '@marketpilot/contracts';

describe('plan dates', () => {
  it('ends a week on the seventh calendar day, counting the start day', () => {
    expect(planPeriodEnd('2026-12-18')).toBe('2026-12-24');
  });

  it('crosses month and year boundaries', () => {
    expect(addPlanDays('2027-01-29', 6)).toBe('2027-02-04');
    expect(addPlanDays('2026-12-28', 6)).toBe('2027-01-03');
    expect(addPlanDays('2028-02-28', 1)).toBe('2028-02-29');
  });

  it('numbers weekdays Monday first', () => {
    expect(weekdayOfPlanDay('2026-12-21')).toBe(0);
    expect(weekdayOfPlanDay('2026-12-18')).toBe(4);
    expect(weekdayOfPlanDay('2026-12-20')).toBe(6);
  });

  it('lists the posting dates of a week that fall inside it', () => {
    expect(postingDatesOf({ from: '2026-12-18', postingDays: [0, 2, 4] })).toEqual(['2026-12-18', '2026-12-21', '2026-12-23']);
  });

  it('reads a planner response from before the start date was shown as having no date today', () => {
    const parsed = plannerSchema.parse({ available: true, enabled: false, canManage: true, waiting: 0, run: null });
    expect(parsed.today).toBeNull();
  });

  it('reads a finished plan without a start day as having none, so the Calendar falls back to today', () => {
    const run = { id: '00000000-0000-4000-8000-000000000000', status: 'ready', total: 2, drafted: 2, message: null };
    expect(plannerSchema.parse({ available: true, enabled: false, canManage: true, waiting: 0, run }).run?.from).toBeNull();
  });
});
