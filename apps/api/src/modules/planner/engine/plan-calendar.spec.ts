import { DomainError } from '@/common';
import { toUtc } from '@/modules/calendar';
import { addMonths, periodEnd, planCalendar, weekdayOf } from './plan-calendar';

const MONDAY = '2027-01-04';

describe('planCalendar', () => {
  it('spreads posts over the chosen weekdays of a week', () => {
    const { to, slots } = planCalendar({ period: 'week', from: MONDAY, postingDays: [0, 2, 4], postsPerDay: 2, time: '18:00' });
    expect(to).toBe('2027-01-10');
    expect(slots).toEqual([
      { day: '2027-01-04', time: '18:00' },
      { day: '2027-01-04', time: '19:00' },
      { day: '2027-01-06', time: '18:00' },
      { day: '2027-01-06', time: '19:00' },
      { day: '2027-01-08', time: '18:00' },
      { day: '2027-01-08', time: '19:00' },
    ]);
  });

  it('plans a month with the same engine as a week', () => {
    const { to, slots } = planCalendar({ period: 'month', from: MONDAY, postingDays: [0, 1, 2, 3, 4, 5, 6], postsPerDay: 1, time: '18:00' });
    expect(to).toBe('2027-02-03');
    expect(slots).toHaveLength(31);
    expect(slots[0]).toEqual({ day: '2027-01-04', time: '18:00' });
    expect(slots.at(-1)).toEqual({ day: '2027-02-03', time: '18:00' });
  });

  it('keeps only the chosen weekdays in a month', () => {
    const { slots } = planCalendar({ period: 'month', from: MONDAY, postingDays: [0], postsPerDay: 1, time: '09:15' });
    expect(slots.map((s) => s.day)).toEqual(['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25', '2027-02-01']);
    expect(slots.every((s) => s.time === '09:15')).toBe(true);
  });

  it('refuses posts per day that run past midnight', () => {
    expect(() => planCalendar({ period: 'week', from: MONDAY, postingDays: [0], postsPerDay: 3, time: '23:30' })).toThrow(DomainError);
  });
});

describe('calendar arithmetic', () => {
  it('maps weekdays Monday-first', () => {
    expect(weekdayOf('2027-01-04')).toBe(0);
    expect(weekdayOf('2027-01-10')).toBe(6);
  });

  it('clamps a month that is shorter in the next month', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(periodEnd('month', '2027-01-31')).toBe('2027-02-27');
  });
});

describe('brand time zone', () => {
  it('keeps the brand wall clock across the start of US daylight saving time', () => {
    // Clocks move forward on 14 March 2027: 18:00 is 23:00 UTC before, 22:00 UTC after.
    expect(toUtc('2027-03-13', '18:00', 'America/New_York').toISOString()).toBe('2027-03-13T23:00:00.000Z');
    expect(toUtc('2027-03-14', '18:00', 'America/New_York').toISOString()).toBe('2027-03-14T22:00:00.000Z');
  });
});
