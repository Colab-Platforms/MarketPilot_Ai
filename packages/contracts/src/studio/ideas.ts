import { z } from 'zod';
import { HEADLINE_MAX_CHARS, BRIEF_MAX_CHARS, imageDesignSchema, imageFormatSchema } from './image';
import { REEL_NOTES_MAX_CHARS, reelGoalSchema, reelLanguageSchema } from './reel';

// Daily ideas (docs/DAILY_IDEAS.md): 4 post and 4 reel ideas per brand per day.
export const DAILY_IDEAS_PER_KIND = 4;

export const ideaKindSchema = z.enum(['post', 'reel']);
export type IdeaKind = z.infer<typeof ideaKindSchema>;

// Why an idea fits today. `evergreen` is for brand ideas that need no news hook.
export const ideaReasonTypeSchema = z.enum(['trend', 'occasion', 'competitor', 'season', 'evergreen']);
export type IdeaReasonType = z.infer<typeof ideaReasonTypeSchema>;

export const IDEA_REASON_LABELS: Record<IdeaReasonType, string> = {
  trend: 'Trending',
  occasion: 'Occasion',
  competitor: 'Stand out',
  season: 'Seasonal',
  evergreen: 'Brand story',
};

export const ideaReasonSchema = z.object({
  type: ideaReasonTypeSchema,
  // A short line for the card, e.g. "Christmas is in 3 days".
  label: z.string(),
});
export type IdeaReason = z.infer<typeof ideaReasonSchema>;

// What "Use" fills in the Create settings. Every field is a suggestion the owner can change.
export const postPrefillSchema = z.object({
  kind: z.literal('post'),
  brief: z.string().max(BRIEF_MAX_CHARS),
  headline: z.string().max(HEADLINE_MAX_CHARS).nullable(),
  design: imageDesignSchema.nullable(),
  format: imageFormatSchema,
  productId: z.string().uuid().nullable(),
  // Set when the idea is a carousel of this many slides.
  slides: z.number().int().nullable().default(null),
});
export const reelPrefillSchema = z.object({
  kind: z.literal('reel'),
  goal: reelGoalSchema,
  lengthSeconds: z.union([z.literal(15), z.literal(30)]),
  language: reelLanguageSchema.nullable(),
  notes: z.string().max(REEL_NOTES_MAX_CHARS),
  productId: z.string().uuid().nullable(),
});
export const ideaPrefillSchema = z.discriminatedUnion('kind', [postPrefillSchema, reelPrefillSchema]);
export type PostPrefill = z.infer<typeof postPrefillSchema>;
export type ReelPrefill = z.infer<typeof reelPrefillSchema>;
export type IdeaPrefill = z.infer<typeof ideaPrefillSchema>;

export const dailyIdeaStatusSchema = z.enum(['new', 'used', 'dismissed']);

export const dailyIdeaSchema = z.object({
  id: z.string().uuid(),
  position: z.number().int(),
  productId: z.string().uuid().nullable(),
  productName: z.string().nullable(),
  title: z.string(),
  hook: z.string(),
  whyNow: ideaReasonSchema,
  // For posts: the format of the post (e.g. "Offer post"). For reels: the reel format (e.g. "POV").
  format: z.string(),
  prefill: ideaPrefillSchema,
  status: dailyIdeaStatusSchema,
  // The content strategy pillar this idea belongs to, and whether today's schedule asks for it.
  pillar: z.string().nullable(),
  planned: z.boolean(),
});
export type DailyIdea = z.infer<typeof dailyIdeaSchema>;

export const ideaBatchStatusSchema = z.enum(['queued', 'running', 'ready', 'failed']);

export const ideaBatchSchema = z.object({
  kind: ideaKindSchema,
  // The brand's local date, YYYY-MM-DD.
  day: z.string(),
  status: ideaBatchStatusSchema,
  message: z.string().nullable(),
  ideas: z.array(dailyIdeaSchema),
});
export type IdeaBatch = z.infer<typeof ideaBatchSchema>;

export const ideasResponseSchema = z.object({
  // False when no model is set up, so the row is hidden instead of failing.
  available: z.boolean(),
  batch: ideaBatchSchema.nullable(),
});
export type IdeasResponse = z.infer<typeof ideasResponseSchema>;

export const ideasQuerySchema = z.object({ kind: ideaKindSchema });
