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

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a date like 2026-12-21');
const clock = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Use a time like 18:30');

const settingsShape = {
  format: planFormatSchema,
  period: planPeriodSchema,
  postsPerDay: z.number().int().min(1).max(PLAN_MAX_POSTS_PER_DAY),
  // Monday is 0, Sunday is 6.
  postingDays: z.array(z.number().int().min(0).max(6)).min(1).max(7),
  time: clock,
  productIds: z.array(z.string().uuid()).max(PLAN_MAX_PRODUCTS),
  platforms: z.array(postPlatformSchema).min(1).max(2),
};

// Each list may hold an item once. Applied to both the stored snapshot and the request.
function distinctLists(value: Partial<Record<'postingDays' | 'productIds' | 'platforms', unknown[]>>, ctx: z.RefinementCtx) {
  for (const key of ['postingDays', 'productIds', 'platforms'] as const) {
    const items = value[key] ?? [];
    if (new Set(items).size !== items.length) {
      ctx.addIssue({ code: z.ZodIssueCode.custom, path: [key], message: 'Each choice can be picked once' });
    }
  }
}

// The settings the owner chose in the popup. The plan stores this as a snapshot, so later account
// changes do not alter a plan already in review.
export const planSettingsSchema = z.object(settingsShape).strict().superRefine(distinctLists);
export type PlanSettings = z.infer<typeof planSettingsSchema>;

// The request: the settings plus the first day to plan, in the brand's time zone. Null means
// tomorrow, which the server works out from the brand's time zone.
export const createPlanSchema = z
  .object({ ...settingsShape, startDay: isoDay.nullable().default(null) })
  .strict()
  .superRefine(distinctLists);
export type CreatePlanInput = z.input<typeof createPlanSchema>;
export type CreatePlan = z.output<typeof createPlanSchema>;
