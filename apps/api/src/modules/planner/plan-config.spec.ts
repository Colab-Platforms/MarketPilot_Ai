import { createPlanSchema, planSettingsSchema, resizePlanTimes } from '@marketpilot/contracts';

const base = {
  format: 'image',
  period: 'week',
  postingDates: ['2099-01-05', '2099-01-07', '2099-01-09'],
  productIds: [],
  platforms: ['instagram'],
};

const request = (overrides: Record<string, unknown>) => ({ ...base, startDay: null, postsPerDay: 1, times: ['18:00'], ...overrides });

function issuesOf(result: { success: boolean; error?: { issues: { path: (string | number)[] }[] } }): string[] {
  return result.success ? [] : result.error!.issues.map((issue) => issue.path.join('.'));
}

describe('createPlanSchema: one time per post', () => {
  it('accepts one time for one post a day', () => {
    expect(createPlanSchema.safeParse(request({ postsPerDay: 1, times: ['09:00'] })).success).toBe(true);
  });

  it('accepts two independent times for two posts a day', () => {
    const parsed = createPlanSchema.safeParse(request({ postsPerDay: 2, times: ['09:00', '18:00'] }));
    expect(parsed.success).toBe(true);
    expect(parsed.success && parsed.data.times).toEqual(['09:00', '18:00']);
  });

  it('accepts up to four times for four posts a day', () => {
    expect(createPlanSchema.safeParse(request({ postsPerDay: 4, times: ['07:00', '11:00', '15:00', '19:00'] })).success).toBe(true);
  });

  it('rejects a time count that does not match the posts per day', () => {
    expect(issuesOf(createPlanSchema.safeParse(request({ postsPerDay: 3, times: ['09:00', '18:00'] })))).toContain('times');
  });

  it('rejects two posts at the same time', () => {
    expect(issuesOf(createPlanSchema.safeParse(request({ postsPerDay: 2, times: ['18:00', '18:00'] })))).toContain('times');
  });

  it('rejects a malformed time', () => {
    expect(createPlanSchema.safeParse(request({ times: ['25:00'] })).success).toBe(false);
  });

  it('rejects more than four times', () => {
    expect(createPlanSchema.safeParse(request({ postsPerDay: 4, times: ['07:00', '09:00', '11:00', '13:00', '15:00'] })).success).toBe(false);
  });

  it('refuses the old single time field', () => {
    expect(createPlanSchema.safeParse({ ...request({}), time: '18:00', times: undefined }).success).toBe(false);
  });
});

describe('planSettingsSchema: stored plans', () => {
  it('reads a plan saved before per-post times, keeping the hourly steps it was made with', () => {
    const stored = { ...base, postsPerDay: 3, time: '18:00', times: undefined, productIds: [] };
    const parsed = planSettingsSchema.parse(stored);
    expect(parsed.times).toEqual(['18:00', '19:00', '20:00']);
    expect('time' in parsed).toBe(false);
  });

  it('reads a single-post plan saved before per-post times', () => {
    expect(planSettingsSchema.parse({ ...base, postsPerDay: 1, time: '09:15', productIds: [] }).times).toEqual(['09:15']);
  });

  it('reads a plan saved with times as it is', () => {
    const parsed = planSettingsSchema.parse({ ...base, postsPerDay: 2, times: ['09:00', '18:00'], productIds: [] });
    expect(parsed.times).toEqual(['09:00', '18:00']);
  });
});

describe('resizePlanTimes', () => {
  it('keeps the times already chosen when another post is added', () => {
    expect(resizePlanTimes(['09:00'], 2)).toEqual(['09:00', '18:00']);
  });

  it('adds defaults that are not already used', () => {
    const grown = resizePlanTimes(['18:00', '09:00'], 3);
    expect(grown.slice(0, 2)).toEqual(['18:00', '09:00']);
    expect(new Set(grown).size).toBe(3);
  });

  it('drops the last times when posts are removed', () => {
    expect(resizePlanTimes(['09:00', '13:00', '20:00'], 1)).toEqual(['09:00']);
  });
});

describe('posting dates', () => {
  it('accepts chosen dates in the request', () => {
    expect(createPlanSchema.safeParse(request({ postingDates: ['2099-01-05'] })).success).toBe(true);
  });

  it('refuses the old weekday list in the request', () => {
    expect(createPlanSchema.safeParse({ ...request({}), postingDates: undefined, postingDays: [0] }).success).toBe(false);
  });

  it('refuses a date that is not a calendar day', () => {
    expect(createPlanSchema.safeParse(request({ postingDates: ['2099-13-40'] })).success).toBe(false);
  });

  it('refuses the same date twice', () => {
    expect(issuesOf(createPlanSchema.safeParse(request({ postingDates: ['2099-01-05', '2099-01-05'] })))).toContain('postingDates');
  });

  it('refuses more than seven dates', () => {
    const eight = Array.from({ length: 8 }, (_, i) => `2099-01-0${i + 1}`);
    expect(createPlanSchema.safeParse(request({ postingDates: eight })).success).toBe(false);
  });

  it('reads a saved plan that stored weekdays, unchanged', () => {
    const parsed = planSettingsSchema.parse({ ...base, postingDays: [0, 2, 4], postsPerDay: 1, times: ['18:00'], productIds: [] });
    expect(parsed.postingDays).toEqual([0, 2, 4]);
  });

  it('reads a saved plan that stored chosen dates', () => {
    const parsed = planSettingsSchema.parse({ ...base, postingDates: ['2099-01-05'], postsPerDay: 1, times: ['18:00'], productIds: [] });
    expect(parsed.postingDates).toEqual(['2099-01-05']);
  });

  it('refuses a saved plan with neither weekdays nor dates', () => {
    const withoutDays = { format: 'image', period: 'week', platforms: ['instagram'], postsPerDay: 1, times: ['18:00'], productIds: [] };
    expect(planSettingsSchema.safeParse(withoutDays).success).toBe(false);
  });
});

