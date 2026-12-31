import { z } from 'zod';
import { PILLAR_CATEGORIES, type PillarCategory } from './categories';

// Content strategy (docs/CONTENT_STRATEGY.md): what one brand posts about, how often and in what voice.
export * from './plan';
export * from './categories';

export const pillarCategorySchema = z.enum(PILLAR_CATEGORIES);

// What a pillar may need from the owner before it can run.
export const PILLAR_NEEDS = ['product_photos', 'customer_reviews', 'on_camera', 'behind_the_scenes'] as const;
export const pillarNeedSchema = z.enum(PILLAR_NEEDS);
export type PillarNeed = z.infer<typeof pillarNeedSchema>;

export const POSTING_FREQUENCIES = ['rarely', 'weekly_1_2', 'weekly_3_5', 'daily'] as const;
export const postingFrequencySchema = z.enum(POSTING_FREQUENCIES);

export const brandStageSchema = z.enum(['new', 'growing', 'established']);
export type BrandStage = z.infer<typeof brandStageSchema>;

export const MIN_PILLARS = 3;
export const MAX_PILLARS = 5;
export const MAX_PIECES_PER_WEEK = 14;
export const MAX_REELS_PER_MONTH = 12;
export const MAX_CAROUSELS_PER_MONTH = 12;
export const MAX_THEMES = 5;

const weekdaySchema = z.number().int().min(1).max(7);
const followerCountSchema = z.number().int().min(0).max(1_000_000_000).nullable();
const profileLinkSchema = z.string().trim().max(300);
const text = (max: number) => z.string().trim().max(max);

export const strategyIntakeSchema = z
  .object({
    primaryObjective: z.string().min(1).max(40),
    secondaryObjectives: z.array(z.string().max(40)).max(10),
    audienceSummary: text(400),
    customerReach: z.string().max(40).nullable(),
    preferredChannels: z.array(z.string().max(40)).min(1).max(10),
    toneOfVoice: z.string().max(40).nullable(),
    topicsToAvoid: z.array(text(80).min(1)).max(30),
    instagramUrl: profileLinkSchema,
    facebookUrl: profileLinkSchema,
    instagramFollowers: followerCountSchema,
    facebookFollowers: followerCountSchema,
    postingFrequency: postingFrequencySchema,
    whatWorked: text(600),
    canProvide: z.array(pillarNeedSchema).max(PILLAR_NEEDS.length),
    // Real words from real customers. Testimonial content is made only from these.
    reviews: text(1_500),
    postsPerWeek: z.number().int().min(1).max(MAX_PIECES_PER_WEEK),
    postingDays: z.array(weekdaySchema).min(1).max(7),
  })
  .strict();
export type StrategyIntake = z.infer<typeof strategyIntakeSchema>;

// Strategies written before the twelve categories carried one of four types.
const CATEGORY_OF_TYPE: Record<string, PillarCategory> = {
  educational: 'educational',
  promotional: 'showcase',
  entertaining: 'entertainment',
  community: 'community',
};
const upgradePillar = (value: unknown) => {
  const old = value as { type?: string; category?: string } | null;
  return old?.type && !old.category ? { ...old, category: CATEGORY_OF_TYPE[old.type] } : value;
};

const pillarShape = z.object({
  // Stable across versions of a strategy, so results can be compared later.
  key: z.string().min(1).max(40),
  name: z.string().min(1).max(40),
  category: pillarCategorySchema,
  themes: z.array(z.string().min(1).max(80)).max(MAX_THEMES),
  // Concrete posts this business could make, so the owner can judge the pillar.
  examples: z.array(z.string()).default([]),
  usesProduct: z.boolean(),
  needs: z.array(pillarNeedSchema),
  messaging: z.string().max(400),
  creativeDirection: z.string().max(400),
  why: z.string().max(300),
  imagesPerWeek: z.number().int().min(0).max(MAX_PIECES_PER_WEEK),
  reelsPerMonth: z.number().int().min(0).max(MAX_REELS_PER_MONTH),
  // Zero for strategies written before carousels.
  carouselsPerMonth: z.number().int().min(0).max(MAX_CAROUSELS_PER_MONTH).default(0),
  active: z.boolean(),
  // Needs the owner has not met yet; the pillar is paused while any remain.
  missing: z.array(pillarNeedSchema),
});
export const pillarSchema = z.preprocess(upgradePillar, pillarShape);
export type Pillar = z.infer<typeof pillarShape>;

export const isPillarRunning = (pillar: Pick<Pillar, 'active' | 'missing'>) => pillar.active && pillar.missing.length === 0;

export const strategyDocumentSchema = z.object({
  stage: brandStageSchema,
  followers: z.array(z.object({ platform: z.enum(['instagram', 'facebook']), count: z.number().int(), source: z.literal('typed') })),
  summary: z.string(),
  positioning: z.string(),
  // From the competitors the owner confirmed, never written by AI.
  competitors: z.array(z.object({ name: z.string(), positioning: z.string().nullable(), priceRange: z.string().nullable() })),
  gaps: z.array(z.string()),
  messaging: z.object({ voice: z.string(), storytelling: z.string(), callToAction: z.string() }),
  creativeDirection: z.string(),
  boostingNote: z.string(),
  ownerTodo: z.array(z.string()),
  pillars: z.array(pillarSchema as z.ZodType<Pillar, z.ZodTypeDef, unknown>),
  postingDays: z.array(weekdaySchema),
});
export type StrategyDocument = z.infer<typeof strategyDocumentSchema>;

export const strategyStatusSchema = z.enum(['generating', 'failed', 'draft', 'approved', 'superseded']);

export const brandStrategySchema = z.object({
  id: z.string().uuid(),
  version: z.number().int(),
  // Bumped by every edit; a change made from a stale screen is refused.
  revision: z.number().int(),
  status: strategyStatusSchema,
  message: z.string().nullable(),
  document: strategyDocumentSchema.nullable(),
  estimatedCredits: z.number().int(),
  approvedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type BrandStrategy = z.infer<typeof brandStrategySchema>;

export const strategyResponseSchema = z.object({
  // False for creator accounts and when no model is set up.
  available: z.boolean(),
  canManage: z.boolean(),
  // Null when the plan has no fixed allowance.
  monthlyCredits: z.number().int().nullable(),
  reelsIncluded: z.boolean(),
  approved: brandStrategySchema.nullable(),
  // The version being made or edited, if any.
  draft: brandStrategySchema.nullable(),
});
export type StrategyResponse = z.infer<typeof strategyResponseSchema>;

export const strategyIntakeResponseSchema = z.object({
  brandName: z.string(),
  // What is already known; the owner confirms or completes it.
  intake: strategyIntakeSchema.partial(),
});
export type StrategyIntakeResponse = z.infer<typeof strategyIntakeResponseSchema>;

export const pillarEditSchema = z
  .object({
    // Absent for a pillar the owner adds.
    key: z.string().min(1).max(40).optional(),
    name: text(40).min(1),
    category: pillarCategorySchema,
    themes: z.array(text(80).min(1)).max(MAX_THEMES),
    imagesPerWeek: z.number().int().min(0).max(MAX_PIECES_PER_WEEK),
    reelsPerMonth: z.number().int().min(0).max(MAX_REELS_PER_MONTH),
    carouselsPerMonth: z.number().int().min(0).max(MAX_CAROUSELS_PER_MONTH),
    active: z.boolean(),
  })
  .strict();
export type PillarEdit = z.infer<typeof pillarEditSchema>;

export const editStrategySchema = z
  .object({
    revision: z.number().int(),
    postingDays: z.array(weekdaySchema).min(1).max(7),
    pillars: z.array(pillarEditSchema).min(MIN_PILLARS).max(MAX_PILLARS),
  })
  .strict();
export type EditStrategy = z.infer<typeof editStrategySchema>;

export const approveStrategySchema = z.object({ revision: z.number().int() }).strict();
export type ApproveStrategy = z.infer<typeof approveStrategySchema>;
