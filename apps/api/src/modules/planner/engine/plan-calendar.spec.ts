import { DomainError } from '@/common';
import { toLocal, toUtc } from '@/modules/calendar';
import { addMonths, periodEnd, planCalendar, weekdayOf } from './plan-calendar';

const MONDAY = '2027-01-04';

describe('planCalendar', () => {
  it('spreads posts over the chosen weekdays of a week, at each chosen time', () => {
    const { to, slots } = planCalendar({ period: 'week', from: MONDAY, postingDays: [0, 2, 4], postsPerDay: 2, times: ['09:00', '18:00'] });
    expect(to).toBe('2027-01-10');
    expect(slots).toEqual([
      { day: '2027-01-04', time: '09:00' },
      { day: '2027-01-04', time: '18:00' },
      { day: '2027-01-06', time: '09:00' },
      { day: '2027-01-06', time: '18:00' },
      { day: '2027-01-08', time: '09:00' },
      { day: '2027-01-08', time: '18:00' },
    ]);
  });

  it('uses each time as the owner gave it, not an hourly step from the first', () => {
    const { slots } = planCalendar({ period: 'week', from: MONDAY, postingDays: [0], postsPerDay: 3, times: ['09:00', '13:30', '20:15'] });
    expect(slots.map((s) => s.time)).toEqual(['09:00', '13:30', '20:15']);
  });

  it('orders the posts of one day by time, whatever order they were entered in', () => {
    const { slots } = planCalendar({ period: 'week', from: MONDAY, postingDays: [0], postsPerDay: 2, times: ['18:00', '09:00'] });
    expect(slots.map((s) => s.time)).toEqual(['09:00', '18:00']);
  });

  it('plans a month with the same engine as a week', () => {
    const { to, slots } = planCalendar({ period: 'month', from: MONDAY, postingDays: [0, 1, 2, 3, 4, 5, 6], postsPerDay: 1, times: ['18:00'] });
    expect(to).toBe('2027-02-03');
    expect(slots).toHaveLength(31);
    expect(slots[0]).toEqual({ day: '2027-01-04', time: '18:00' });
    expect(slots.at(-1)).toEqual({ day: '2027-02-03', time: '18:00' });
  });

  it('keeps only the chosen weekdays in a month', () => {
    const { slots } = planCalendar({ period: 'month', from: MONDAY, postingDays: [0], postsPerDay: 1, times: ['09:15'] });
    expect(slots.map((s) => s.day)).toEqual(['2027-01-04', '2027-01-11', '2027-01-18', '2027-01-25', '2027-02-01']);
    expect(slots.every((s) => s.time === '09:15')).toBe(true);
  });

  it('refuses a number of times that does not match the posts per day', () => {
    expect(() => planCalendar({ period: 'week', from: MONDAY, postingDays: [0], postsPerDay: 2, times: ['09:00'] })).toThrow(DomainError);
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

  it('keeps a second post at its own wall clock time on the day clocks move', () => {
    expect(toUtc('2027-03-14', '09:00', 'America/New_York').toISOString()).toBe('2027-03-14T13:00:00.000Z');
    expect(toUtc('2027-03-14', '20:00', 'America/New_York').toISOString()).toBe('2027-03-15T00:00:00.000Z');
  });
});

describe('plan period from a chosen start date', () => {
  const week = { period: 'week' as const, postsPerDay: 1, times: ['18:00'] };

  it('includes the start day: a Friday start runs to the Thursday after', () => {
    expect(planCalendar({ ...week, from: '2026-12-18', postingDays: [4] }).to).toBe('2026-12-24');
  });

  it('places Monday, Wednesday and Friday posts inside the range only', () => {
    const { slots } = planCalendar({ ...week, from: '2026-12-18', postingDays: [0, 2, 4] });
    expect(slots.map((slot) => slot.day)).toEqual(['2026-12-18', '2026-12-21', '2026-12-23']);
  });

  it('crosses a month boundary', () => {
    const { to, slots } = planCalendar({ ...week, from: '2027-01-29', postingDays: [6] });
    expect(to).toBe('2027-02-04');
    expect(slots.map((slot) => slot.day)).toEqual(['2027-01-31']);
  });

  it('crosses a year boundary', () => {
    const { to, slots } = planCalendar({ ...week, from: '2026-12-28', postingDays: [0, 4] });
    expect(to).toBe('2027-01-03');
    expect(slots.map((slot) => slot.day)).toEqual(['2026-12-28', '2027-01-01']);
  });

  it('skips the times of today that have passed and keeps the later ones', () => {
    const { slots, passed } = planCalendar({
      period: 'week',
      from: MONDAY,
      postingDays: [0, 1],
      postsPerDay: 4,
      times: ['09:00', '13:00', '18:00', '20:00'],
      notBefore: { day: MONDAY, time: '13:00' },
    });
    expect(slots.filter((slot) => slot.day === MONDAY).map((slot) => slot.time)).toEqual(['18:00', '20:00']);
    expect(slots.filter((slot) => slot.day === '2027-01-05').map((slot) => slot.time)).toEqual(['09:00', '13:00', '18:00', '20:00']);
    expect(passed).toBe(2);
  });

  it('reports an empty period when no posting time is left, for the caller to refuse', () => {
    const { slots, passed } = planCalendar({
      period: 'week',
      from: MONDAY,
      postingDays: [0],
      postsPerDay: 1,
      times: ['09:00'],
      notBefore: { day: MONDAY, time: '21:00' },
    });
    expect(slots).toEqual([]);
    expect(passed).toBe(1);
  });

  it('judges today by the brand wall clock across a daylight saving change', () => {
    // 12:30 UTC on 14 March 2027 is 08:30 in New York, after the clocks have moved forward.
    const now = toLocal(new Date('2027-03-14T12:30:00Z'), 'America/New_York');
    const { slots, passed } = planCalendar({
      period: 'week',
      from: '2027-03-14',
      postingDays: [6],
      postsPerDay: 2,
      times: ['08:00', '09:00'],
      notBefore: now,
    });
    expect(now).toEqual({ day: '2027-03-14', time: '08:30' });
    expect(slots).toEqual([{ day: '2027-03-14', time: '09:00' }]);
    expect(passed).toBe(1);
  });

  it('keeps saved plans unchanged when no start-time rule is given', () => {
    const { slots, passed } = planCalendar({ period: 'week', from: MONDAY, postingDays: [0], postsPerDay: 2, times: ['09:00', '18:00'] });
    expect(slots).toHaveLength(2);
    expect(passed).toBe(0);
  });
});

describe('planCalendar with chosen posting dates', () => {
  it('posts on exactly the chosen dates, at each chosen time, in order', () => {
    const { slots } = planCalendar({
      period: 'week',
      from: '2026-12-19',
      postingDates: ['2026-12-22', '2026-12-19'],
      postsPerDay: 2,
      times: ['18:00', '09:00'],
    });
    expect(slots).toEqual([
      { day: '2026-12-19', time: '09:00' },
      { day: '2026-12-19', time: '18:00' },
      { day: '2026-12-22', time: '09:00' },
      { day: '2026-12-22', time: '18:00' },
    ]);
  });

  it('makes one post per chosen date and time: three dates, four times, twelve posts', () => {
    const { slots } = planCalendar({
      period: 'week',
      from: '2027-01-04',
      postingDates: ['2027-01-04', '2027-01-05', '2027-01-08'],
      postsPerDay: 4,
      times: ['09:00', '13:00', '18:00', '20:00'],
    });
    expect(slots).toHaveLength(12);
    expect(new Set(slots.map((slot) => `${slot.day} ${slot.time}`)).size).toBe(12);
    expect([...new Set(slots.map((slot) => slot.time))]).toEqual(['09:00', '13:00', '18:00', '20:00']);
  });

  it('ignores a chosen date that falls outside the seven days', () => {
    const { slots } = planCalendar({
      period: 'week',
      from: '2026-12-19',
      postingDates: ['2026-12-19', '2026-12-26'],
      postsPerDay: 1,
      times: ['18:00'],
    });
    expect(slots.map((slot) => slot.day)).toEqual(['2026-12-19']);
  });

  it('crosses a year boundary with chosen dates', () => {
    const { slots } = planCalendar({
      period: 'week',
      from: '2026-12-28',
      postingDates: ['2027-01-01', '2026-12-29'],
      postsPerDay: 1,
      times: ['18:00'],
    });
    expect(slots.map((slot) => slot.day)).toEqual(['2026-12-29', '2027-01-01']);
  });
});

describe('planCalendar with a day’s own times', () => {
  it('uses the times set for a day instead of the plan’s times, and keeps the other days as they are', () => {
    const { slots } = planCalendar({
      period: 'week',
      from: '2027-01-04',
      postingDates: ['2027-01-04', '2027-01-05'],
      postsPerDay: 2,
      times: ['09:00', '18:00'],
      dayTimes: [{ day: '2027-01-04', times: ['10:30', '20:00'] }],
    });
    expect(slots.filter((slot) => slot.day === '2027-01-04').map((slot) => slot.time)).toEqual(['10:30', '20:00']);
    expect(slots.filter((slot) => slot.day === '2027-01-05').map((slot) => slot.time)).toEqual(['09:00', '18:00']);
  });
});

