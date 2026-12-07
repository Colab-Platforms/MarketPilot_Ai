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
