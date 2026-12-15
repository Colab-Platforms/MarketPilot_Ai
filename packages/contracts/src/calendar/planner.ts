import { z } from 'zod';

// Weekly auto planning (docs/AUTO_PLANNER.md).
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

export const plannerSchema = z.object({
  // False when ideas or images are not set up on this server.
  available: z.boolean(),
  // Whether next weeks are planned without being asked.
  enabled: z.boolean(),
  canManage: z.boolean(),
  // Planned drafts still waiting for a yes or no.
  waiting: z.number().int(),
  run: planRunSchema.nullable(),
});
export type Planner = z.infer<typeof plannerSchema>;

export const setPlannerSchema = z.object({ enabled: z.boolean() }).strict();
export type SetPlanner = z.infer<typeof setPlannerSchema>;
