import { z } from 'zod';
import { DAILY_IDEAS_PER_KIND } from '../studio/ideas';
import { postPlatformSchema } from './post';

// Content formats a plan can make. A format is enabled for the owner only when its handler is
// registered on the server and it is switched on here (docs/AUTO_PLANNER.md).
export const PLAN_FORMATS = [
  { format: 'image', enabled: true },
  { format: 'reel', enabled: false },
] as const;
export const planFormatSchema = z.enum(['image', 'reel']);
export type PlanFormat = z.infer<typeof planFormatSchema>;

// Periods a plan can cover. Month is accepted by the server; the popup switches it on later.
export const PLAN_PERIODS = [
  { period: 'week', enabled: true, days: 7 },
  { period: 'month', enabled: false, days: 31 },
] as const;
export const planPeriodSchema = z.enum(['week', 'month']);
export type PlanPeriod = z.infer<typeof planPeriodSchema>;

// One batch of ideas holds this many per day, so a day cannot ask for more posts than that.
export const PLAN_MAX_POSTS_PER_DAY = DAILY_IDEAS_PER_KIND;
export const PLAN_MAX_PRODUCTS = 50;
export const PLAN_MIN_SLOT_GAP_MINUTES = 60;

// A real calendar day: the shape is checked first, then that the date exists (no 31 February).
const isRealDay = (value: string) => {
  const date = new Date(`${value}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
};
const isoDay = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-12-21')
  .refine(isRealDay, 'Use a date that exists');
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time like 18:30');

// Suggested times for each post, in the order they are offered when another post is added.
export const PLAN_DEFAULT_TIMES = ['18:00', '09:00', '13:00', '20:00'] as const;

const baseShape = {
  format: planFormatSchema,
  period: planPeriodSchema,
  postsPerDay: z.number().int().min(1).max(PLAN_MAX_POSTS_PER_DAY),
  // One time for each post a day, in the owner's own words: 09:00 and 18:00 are not an hourly step.
  times: z.array(clock).min(1).max(PLAN_MAX_POSTS_PER_DAY),
  productIds: z.array(z.string().uuid()).max(PLAN_MAX_PRODUCTS),
  platforms: z.array(postPlatformSchema).min(1).max(2),
};

// The days a plan posts on, as calendar dates in the brand's timezone. Each one is inside the plan's week.
const postingDatesSchema = z.array(isoDay).min(1).max(7);
// Saved plans from before posting dates were chosen stored weekdays instead: Monday is 0, Sunday is 6.
const postingDaysSchema = z.array(z.number().int().min(0).max(6)).min(1).max(7);

// One day's own times, when the owner changed a post's time on that day. Replaces the plan's times for that day.
const dayTimesSchema = z.object({ day: isoDay, times: z.array(clock).min(1).max(PLAN_MAX_POSTS_PER_DAY) }).strict();

// Every day has one time for each post, and no two posts of a day share a time.
function checkDayTimes(value: { postsPerDay?: number; dayTimes?: { day: string; times: string[] }[] }, ctx: z.RefinementCtx) {
  const days = (value.dayTimes ?? []).map((entry) => entry.day);
  if (new Set(days).size !== days.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['dayTimes'], message: 'Each day has one set of times' });
  }
  for (const entry of value.dayTimes ?? []) {
    if (value.postsPerDay !== undefined && entry.times.length !== value.postsPerDay) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['dayTimes'], message: 'Give one time for each post on that day' });
    }
    if (new Set(entry.times).size !== entry.times.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['dayTimes'], message: 'Each post needs its own time' });
    }
  }
}

// The product for one post: the post's day and time, and the product it is about (null: the brand itself).
const slotAssignmentSchema = z.object({ day: isoDay, time: clock, productId: z.string().uuid().nullable() }).strict();

// Each list may hold an item once. Applied to both the stored snapshot and the request.
function distinctLists(value: Partial<Record<'postingDays' | 'postingDates' | 'productIds' | 'platforms', unknown[]>>, ctx: z.RefinementCtx) {
  for (const key of ['postingDays', 'postingDates', 'productIds', 'platforms'] as const) {
    const items = value[key] ?? [];
    if (new Set(items).size !== items.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: 'Each choice can be picked once' });
    }
  }
}

// One time for each post, and no two posts at the same time on a day.
function checkTimes(value: { postsPerDay?: number; times?: string[] }, ctx: z.RefinementCtx) {
  const times = value.times ?? [];
  if (value.postsPerDay !== undefined && times.length !== value.postsPerDay) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['times'], message: 'Give one time for each post a day' });
  }
  if (new Set(times).size !== times.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['times'], message: 'Each post needs its own time' });
  }
}

const minutesOf = (time: string) => {
  const [hours, minutes] = time.split(':').map(Number) as [number, number];
  return hours * 60 + minutes;
};
const clockOf = (minutes: number) => `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`;

// A plan saved before per-post times has one `time`; its later posts were one hour apart, and it keeps that.
function withTimes(value: unknown): unknown {
  if (typeof value !== 'object' || value === null) return value;
  const { time, times, ...rest } = value as { time?: unknown; times?: unknown; postsPerDay?: unknown };
  if (times !== undefined || typeof time !== 'string') return value;
  const count = typeof rest.postsPerDay === 'number' ? rest.postsPerDay : 1;
  const start = minutesOf(time);
  return { ...rest, times: Array.from({ length: count }, (_, index) => clockOf(start + index * PLAN_MIN_SLOT_GAP_MINUTES)) };
}

// The settings the owner chose in the popup. The plan stores this as a snapshot, so later account
// changes do not alter a plan already in review.
// One product per post. Each post appears once; plans saved before this had none.
function checkAssignments(value: { assignments?: { day: string; time: string }[] }, ctx: z.RefinementCtx) {
  const posts = (value.assignments ?? []).map((assignment) => `${assignment.day} ${assignment.time}`);
  if (new Set(posts).size !== posts.length) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['assignments'], message: 'Each post can have one product' });
  }
}

// Who picks the product of each post: AI, or the owner for every post.
export const planProductModeSchema = z.enum(['ai', 'manual']);
export type PlanProductMode = z.infer<typeof planProductModeSchema>;

// Manual mode needs a product, or none, for every post; AI mode takes no assignments.
function checkProductMode(value: { productMode?: PlanProductMode; assignments?: unknown[] }, ctx: z.RefinementCtx) {
  if (value.productMode === 'manual' && value.assignments === undefined) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['assignments'], message: 'Choose a product, or none, for each post' });
  }
  if (value.productMode === 'ai' && value.assignments !== undefined) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['assignments'], message: 'AI chooses the products, so no product is set per post' });
  }
}

// The mode a plan was made in. Plans saved before modes have none: they are manual when they have per-post
// products, and otherwise the earlier shared plan.
export function postProductModeOf(settings: { productMode?: PlanProductMode; assignments?: unknown[] }): PlanProductMode | 'legacy' {
  if (settings.productMode) return settings.productMode;
  return settings.assignments !== undefined ? 'manual' : 'legacy';
}

export const planSettingsSchema = z.preprocess(
  withTimes,
  z
    .object({
      ...baseShape,
      postingDays: postingDaysSchema.optional(),
      postingDates: postingDatesSchema.optional(),
      assignments: z.array(slotAssignmentSchema).max(PLAN_MAX_POSTS_PER_DAY * 7).optional(),
      productMode: planProductModeSchema.optional(),
      dayTimes: z.array(dayTimesSchema).max(7).optional(),
    })
    .strict()
    .superRefine(distinctLists)
    .superRefine(checkTimes)
    .superRefine(checkAssignments)
    .superRefine(checkProductMode)
    .superRefine(checkDayTimes)
    .superRefine((value, ctx) => {
      if (!value.postingDays && !value.postingDates) {
        ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['postingDates'], message: 'Pick at least one day' });
      }
    }),
);
export type PlanSettings = z.infer<typeof planSettingsSchema>;

// The request: the settings plus the first day to plan, in the brand's time zone. Null means
// tomorrow, which the server works out from the brand's time zone.
export const createPlanSchema = z
  .object({
    ...baseShape,
    postingDates: postingDatesSchema,
    assignments: z.array(slotAssignmentSchema).max(PLAN_MAX_POSTS_PER_DAY * 7).optional(),
    productMode: planProductModeSchema,
    dayTimes: z.array(dayTimesSchema).max(7).optional(),
    startDay: isoDay.nullable().default(null),
  })
  .strict()
  .superRefine(distinctLists)
  .superRefine(checkTimes)
  .superRefine(checkAssignments)
  .superRefine(checkProductMode)
  .superRefine(checkDayTimes);
export type CreatePlanInput = z.input<typeof createPlanSchema>;
export type CreatePlan = z.output<typeof createPlanSchema>;

// The times to show when the owner changes the number of posts a day: the ones already chosen are kept,
// new ones are filled from the suggestions, and removed posts take their times with them.
export function resizePlanTimes(times: readonly string[], count: number): string[] {
  const kept = times.slice(0, count);
  for (const candidate of PLAN_DEFAULT_TIMES) {
    if (kept.length >= count) break;
    if (!kept.includes(candidate)) kept.push(candidate);
  }
  return kept;
}
