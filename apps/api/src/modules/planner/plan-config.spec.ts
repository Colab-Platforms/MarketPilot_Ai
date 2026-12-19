import { createPlanSchema, planItemSchema, planSettingsSchema, postProductModeOf, resizePlanTimes, updatePlanItemSchema } from '@marketpilot/contracts';

const base = {
  format: 'image',
  period: 'week',
  postingDates: ['2099-01-05', '2099-01-07', '2099-01-09'],
  productIds: [],
  platforms: ['instagram'],
};

const request = (overrides: Record<string, unknown>) => ({
  ...base,
  startDay: null,
  postsPerDay: 1,
  times: ['18:00'],
  // Per-post products are the manual mode; a request without them is AI's.
  productMode: overrides.assignments ? 'manual' : 'ai',
  ...overrides,
});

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

describe('post-level product assignments', () => {
  const slot = (day: string, time: string, productId: string | null) => ({ day, time, productId });
  const P1 = '11111111-1111-4111-8111-111111111111';
  const P2 = '22222222-2222-4222-8222-222222222222';

  it('accepts a product for each post, and none for a post without one', () => {
    const parsed = createPlanSchema.safeParse(
      request({ postingDates: ['2099-01-05'], postsPerDay: 2, times: ['09:00', '18:00'], assignments: [slot('2099-01-05', '09:00', P1), slot('2099-01-05', '18:00', null)] }),
    );
    expect(parsed.success).toBe(true);
  });

  it('refuses two assignments for the same post', () => {
    const result = createPlanSchema.safeParse(
      request({ postingDates: ['2099-01-05'], postsPerDay: 1, times: ['09:00'], assignments: [slot('2099-01-05', '09:00', P1), slot('2099-01-05', '09:00', P2)] }),
    );
    expect(issuesOf(result)).toContain('assignments');
  });

  it('keeps plans saved before assignments with no assignments', () => {
    const parsed = planSettingsSchema.parse({ ...base, postingDays: [0], postsPerDay: 1, times: ['18:00'], productIds: [] });
    expect(parsed.assignments).toBeUndefined();
  });

  it('lets a plan item change its product, or ask for its idea to be made again, but nothing else', () => {
    expect(updatePlanItemSchema.safeParse({ version: 1, productId: P2 }).success).toBe(true);
    expect(updatePlanItemSchema.safeParse({ version: 1, productId: null }).success).toBe(true);
    expect(updatePlanItemSchema.safeParse({ version: 1, regenerate: true }).success).toBe(true);
    expect(updatePlanItemSchema.safeParse({ version: 1, regenerate: false }).success).toBe(false);
  });

  it('marks a plan item whose idea was made for another product, and defaults to not marked', () => {
    const item = { id: '33333333-3333-4333-8333-333333333333', position: 0, day: '2099-01-05', time: '09:00', title: 't', hook: 'h', productId: P1, productName: null, platforms: ['instagram'], status: 'proposed', message: null, format: 'image' };
    expect(planItemSchema.parse(item).needsRegenerate).toBe(false);
    expect(planItemSchema.parse({ ...item, needsRegenerate: true }).needsRegenerate).toBe(true);
  });
});

describe('product modes', () => {
  const P1 = '11111111-1111-4111-8111-111111111111';
  const slot = (day: string, time: string, productId: string | null) => ({ day, time, productId });
  const manualRequest = (overrides: Record<string, unknown>) =>
    request({ postingDates: ['2099-01-05'], postsPerDay: 1, times: ['09:00'], productMode: 'manual', assignments: [slot('2099-01-05', '09:00', P1)], ...overrides });

  it('lets AI choose the product, with no assignments', () => {
    expect(createPlanSchema.safeParse(request({ productMode: 'ai' })).success).toBe(true);
  });

  it('requires assignments in manual mode', () => {
    expect(createPlanSchema.safeParse(request({ productMode: 'manual' })).success).toBe(false);
  });

  it('refuses assignments in AI mode, where they would be ignored', () => {
    expect(createPlanSchema.safeParse(manualRequest({ productMode: 'ai' })).success).toBe(false);
  });

  it('requires a product mode for a new plan', () => {
    expect(createPlanSchema.safeParse({ ...request({}), productMode: undefined }).success).toBe(false);
  });

  it('reads a plan saved before modes as manual when it has assignments, and as the earlier shared plan without them', () => {
    expect(planSettingsSchema.parse({ ...base, postingDays: [0], postsPerDay: 1, times: ['18:00'], productIds: [], assignments: [slot('2099-01-05', '18:00', null)] }).productMode).toBeUndefined();
    expect(planSettingsSchema.parse({ ...base, postingDays: [0], postsPerDay: 1, times: ['18:00'], productIds: [] }).productMode).toBeUndefined();
  });

  it('names the mode a saved plan was made in, with an earlier plan treated as the shared one', () => {
    expect(postProductModeOf(planSettingsSchema.parse({ ...base, productMode: 'ai', postingDays: [0], postsPerDay: 1, times: ['18:00'], productIds: [] }))).toBe('ai');
    expect(postProductModeOf(planSettingsSchema.parse({ ...base, postingDays: [0], postsPerDay: 1, times: ['18:00'], productIds: [], assignments: [slot('2099-01-05', '18:00', P1)] }))).toBe('manual');
    expect(postProductModeOf(planSettingsSchema.parse({ ...base, postingDays: [0], postsPerDay: 1, times: ['18:00'], productIds: [] }))).toBe('legacy');
  });
});

describe('a day’s own times', () => {
  const P1 = '11111111-1111-4111-8111-111111111111';
  it('accepts a day with its own times, one per post', () => {
    const parsed = planSettingsSchema.parse({
      ...base,
      postingDates: ['2099-01-05'],
      postsPerDay: 2,
      times: ['09:00', '18:00'],
      productIds: [],
      dayTimes: [{ day: '2099-01-05', times: ['10:30', '20:00'] }],
      assignments: [
        { day: '2099-01-05', time: '10:30', productId: P1 },
        { day: '2099-01-05', time: '20:00', productId: null },
      ],
    });
    expect(parsed.dayTimes).toEqual([{ day: '2099-01-05', times: ['10:30', '20:00'] }]);
  });

  it('refuses a day whose times do not match the posts per day, or repeat a time', () => {
    const withDayTimes = (dayTimes: unknown) =>
      planSettingsSchema.safeParse({ ...base, postingDates: ['2099-01-05'], postsPerDay: 2, times: ['09:00', '18:00'], productIds: [], dayTimes });
    expect(withDayTimes([{ day: '2099-01-05', times: ['10:30'] }]).success).toBe(false);
    expect(withDayTimes([{ day: '2099-01-05', times: ['10:30', '10:30'] }]).success).toBe(false);
  });
});

