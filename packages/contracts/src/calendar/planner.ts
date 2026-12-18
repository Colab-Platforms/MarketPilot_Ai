import { z } from 'zod';
import { planFormatSchema, planPeriodSchema, planSettingsSchema } from './plan-config';
import { postPlatformSchema } from './post';

// Weekly auto planning (docs/AUTO_PLANNER.md). The first two constants describe the automatic
// weekly plan; configured plans use planSettingsSchema.
export const PLAN_POSTS_PER_WEEK = 3;
export const PLAN_DAYS = 7;

export const planRunStatusSchema = z.enum(['queued', 'running', 'ready', 'failed']);
export type PlanRunStatus = z.infer<typeof planRunStatusSchema>;

export const planRunSchema = z.object({
  id: z.string().uuid(),
  status: planRunStatusSchema,
  // Both 0 while today's ideas are still being written.
  total: z.number().int(),
  drafted: z.number().int(),
  message: z.string().nullable(),
});
export type PlanRun = z.infer<typeof planRunSchema>;

// A plan the owner is still looking at, or whose drafts are being made.
export const planReviewStatusSchema = z.enum(['building', 'review', 'queued', 'running', 'ready', 'failed', 'cancelled']);
export const planItemStatusSchema = z.enum(['proposed', 'waiting', 'making', 'done', 'failed', 'removed']);

export const planItemSchema = z.object({
  id: z.string().uuid(),
  position: z.number().int(),
  day: z.string(),
  time: z.string(),
  format: planFormatSchema,
  title: z.string(),
  hook: z.string(),
  productId: z.string().uuid().nullable(),
  productName: z.string().nullable(),
  platforms: z.array(postPlatformSchema),
  status: planItemStatusSchema,
  message: z.string().nullable(),
});
export type PlanItem = z.infer<typeof planItemSchema>;

export const planReviewSchema = z.object({
  id: z.string().uuid(),
  status: planReviewStatusSchema,
  // Changes with every edit. Edits and confirmation must quote the version they were made from.
  version: z.number().int().positive(),
  period: planPeriodSchema,
  from: z.string(),
  to: z.string(),
  settings: planSettingsSchema.nullable(),
  message: z.string().nullable(),
  items: z.array(planItemSchema),
});
export type PlanReview = z.infer<typeof planReviewSchema>;

export const plannerSchema = z.object({
  // False when ideas or images are not set up on this server.
  available: z.boolean(),
  // Whether next weeks are planned without being asked.
  enabled: z.boolean(),
  canManage: z.boolean(),
  // Planned drafts still waiting for a yes or no.
  waiting: z.number().int(),
  run: planRunSchema.nullable(),
  // The configured plan being reviewed or drafted, if there is one.
  review: planReviewSchema.nullable().default(null),
});
export type Planner = z.infer<typeof plannerSchema>;

export const setPlannerSchema = z.object({ enabled: z.boolean() }).strict();
export type SetPlanner = z.infer<typeof setPlannerSchema>;

// Edits to one planned item. Every field is optional; a change needs the plan version it was made from.
export const updatePlanItemSchema = z
  .object({
    version: z.number().int().positive(),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    time: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/).optional(),
    removed: z.boolean().optional(),
  })
  .strict();
export type UpdatePlanItem = z.infer<typeof updatePlanItemSchema>;

export const planVersionSchema = z.object({ version: z.number().int().positive() }).strict();
export type PlanVersion = z.infer<typeof planVersionSchema>;
