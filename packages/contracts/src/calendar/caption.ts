import { z } from 'zod';
import { contentLanguageSchema } from '../common/language';
import { postPlatformSchema } from './post';
import { POST_MEDIA_MAX } from './rules';

export const CAPTION_NOTE_MAX_CHARS = 500;

export const suggestCaptionSchema = z
  .object({
    assetIds: z.array(z.string().uuid()).min(1, 'Pick a picture or video').max(POST_MEDIA_MAX),
    platforms: z.array(postPlatformSchema).min(1, 'Pick at least one place to post'),
    note: z.string().trim().max(CAPTION_NOTE_MAX_CHARS).default(''),
    // Left out, the brand's main language is used.
    language: contentLanguageSchema.optional(),
  })
  .strict();
export type SuggestCaptionInput = z.input<typeof suggestCaptionSchema>;
export type SuggestCaption = z.output<typeof suggestCaptionSchema>;

export const captionSuggestionsSchema = z.object({
  options: z.array(z.object({ caption: z.string(), hashtags: z.array(z.string()) })),
});
export type CaptionSuggestions = z.infer<typeof captionSuggestionsSchema>;

export const CAPTION_REWRITE_MAX_CHARS = 300;

// Asks for a new caption for a saved planner post. The version is the one the owner is looking at, so a
// rewrite made from an old caption is refused rather than applied.
export const rewriteCaptionSchema = z
  .object({
    version: z.number().int().positive(),
    // One id per Generate click. A retry of the same request repeats it, so it is charged only once.
    requestId: z.string().uuid(),
    instruction: z
      .string()
      .trim()
      .min(1, 'Say what to change')
      .max(CAPTION_REWRITE_MAX_CHARS, `Keep it under ${CAPTION_REWRITE_MAX_CHARS} characters`),
  })
  .strict();
export type RewriteCaptionInput = z.input<typeof rewriteCaptionSchema>;
export type RewriteCaption = z.output<typeof rewriteCaptionSchema>;

// A preview. Nothing is saved until the owner applies it through the post's own update.
export const captionRewriteSchema = z.object({ caption: z.string(), hashtags: z.array(z.string()) });
export type CaptionRewrite = z.infer<typeof captionRewriteSchema>;
