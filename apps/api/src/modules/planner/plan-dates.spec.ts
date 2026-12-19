import { addPlanDays, defaultPostingDates, planPeriodEnd, planWeekDays, plannerSchema, postingDatesOf, reconcilePostingDates, weekdayOfPlanDay } from '@marketpilot/contracts';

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

  it('shows the seven days from a Saturday start, Saturday first', () => {
    const days = planWeekDays('2026-12-19');
    expect(days).toHaveLength(7);
    expect(days[0]).toBe('2026-12-19');
    expect(days[6]).toBe('2026-12-25');
    expect(weekdayOfPlanDay(days[0]!)).toBe(5);
  });

  it('shows the seven days from a Monday start, ending on the Sunday', () => {
    expect(planWeekDays('2026-12-21')).toEqual(['2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27']);
  });

  it('crosses a month boundary in the seven days', () => {
    expect(planWeekDays('2027-01-29')).toEqual(['2027-01-29', '2027-01-30', '2027-01-31', '2027-02-01', '2027-02-02', '2027-02-03', '2027-02-04']);
  });

  it('crosses a year boundary in the seven days', () => {
    expect(planWeekDays('2026-12-28')).toContain('2027-01-01');
    expect(planWeekDays('2026-12-28').at(-1)).toBe('2027-01-03');
  });

  it('defaults to the Monday, Wednesday and Friday of the chosen week', () => {
    expect(defaultPostingDates('2026-12-19')).toEqual(['2026-12-21', '2026-12-23', '2026-12-25']);
  });

  it('keeps the dates that stay in the new week and drops the ones that fall outside it', () => {
    const kept = reconcilePostingDates(['2026-12-19', '2026-12-22', '2026-12-25'], '2026-12-21');
    expect(kept).toEqual(['2026-12-22', '2026-12-25']);
    expect(reconcilePostingDates(['2026-12-19'], '2026-12-21')).toEqual([]);
  });
});
