import { z } from 'zod';
import { assetKindSchema } from '../assets';
import {
  POST_CAPTION_MAX_CHARS,
  POST_FIRST_COMMENT_MAX_CHARS,
  POST_HASHTAGS_MAX,
  POST_MEDIA_MAX,
  POST_NOTE_MAX_CHARS,
  POST_TITLE_MAX_CHARS,
} from './rules';

export const postPlatformSchema = z.enum(['instagram', 'facebook']);
export type PostPlatform = z.infer<typeof postPlatformSchema>;

export const postFormatSchema = z.enum(['image', 'carousel', 'reel']);
export type PostFormat = z.infer<typeof postFormatSchema>;

export const postApprovalSchema = z.enum(['pending', 'approved', 'rejected']);
export type PostApproval = z.infer<typeof postApprovalSchema>;

export const targetStatusSchema = z.enum([
  'waiting',
  'publishing',
  'verifying',
  'retry_wait',
  'published',
  'failed',
  'missed',
  'cancelled',
]);
export type TargetStatus = z.infer<typeof targetStatusSchema>;

// Derived from the time, the approval and the targets; never stored.
export const postStatusSchema = z.enum([
  'ready',
  'needs_approval',
  'rejected',
  'scheduled',
  'publishing',
  'published',
  'partial',
  'failed',
  'missed',
]);
export type PostStatus = z.infer<typeof postStatusSchema>;

export const calendarDaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Pick a day');
export const clockTimeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, 'Pick a time');

export const postMediaSchema = z.object({
  assetId: z.string().uuid(),
  kind: assetKindSchema,
  url: z.string().url(),
  // True only for a generated image: the copilot can edit it. Uploaded pictures are never editable.
  editable: z.boolean().optional(),
});
export type PostMedia = z.infer<typeof postMediaSchema>;

// A null count means the platform did not report it, which is not the same as zero.
export const postMetricsSchema = z.object({
  likes: z.number().int().nullable(),
  comments: z.number().int().nullable(),
  shares: z.number().int().nullable(),
  saves: z.number().int().nullable(),
  reach: z.number().int().nullable(),
  views: z.number().int().nullable(),
  fetchedAt: z.string(),
});
export type PostMetrics = z.infer<typeof postMetricsSchema>;

export const postTargetSchema = z.object({
  platform: postPlatformSchema,
  status: targetStatusSchema,
  permalink: z.string().nullable(),
  errorMessage: z.string().nullable(),
  metrics: postMetricsSchema.nullable(),
});
export type PostTarget = z.infer<typeof postTargetSchema>;

export const postSchema = z.object({
  id: z.string().uuid(),
  version: z.number().int(),
  format: postFormatSchema,
  title: z.string(),
  caption: z.string(),
  hashtags: z.array(z.string()),
  linkUrl: z.string().nullable(),
  firstComment: z.string().nullable(),
  // The day and time in the brand's time zone; both null while the post is not on the calendar.
  day: z.string().nullable(),
  time: z.string().nullable(),
  approval: postApprovalSchema,
  rejectionNote: z.string().nullable(),
  status: postStatusSchema,
  // Made by Plan my week. Only these posts' captions can be rewritten with AI.
  fromPlanner: z.boolean(),
  media: z.array(postMediaSchema),
  targets: z.array(postTargetSchema),
});
export type Post = z.infer<typeof postSchema>;

export const calendarQuerySchema = z.object({ from: calendarDaySchema, to: calendarDaySchema }).strict();
export type CalendarQuery = z.infer<typeof calendarQuerySchema>;

export const calendarSchema = z.object({
  today: calendarDaySchema,
  timeZone: z.string(),
  // False until Facebook and Instagram publishing is connected: nothing goes out by itself.
  publishingAvailable: z.boolean(),
  posts: z.array(postSchema),
});
export type Calendar = z.infer<typeof calendarSchema>;

export const readyToScheduleSchema = z.object({
  posts: z.array(postSchema),
  assets: z.array(postMediaSchema.extend({ name: z.string().nullable() })),
});
export type ReadyToSchedule = z.infer<typeof readyToScheduleSchema>;

const hashtagSchema = z
  .string()
  .trim()
  .transform((tag) => tag.replace(/^#+/, ''))
  .pipe(z.string().regex(/^[\p{L}\p{M}\p{N}_]{1,100}$/u, 'A hashtag is one word, without spaces or symbols'));

const linkSchema = z
  .string()
  .trim()
  .max(2000)
  .url('Enter a full link')
  .refine((url) => /^https?:\/\//i.test(url), 'Use a link starting with http or https');

const scheduleTimeShape = { day: calendarDaySchema, time: clockTimeSchema };

const contentShape = {
  title: z.string().trim().max(POST_TITLE_MAX_CHARS),
  caption: z.string().trim().max(POST_CAPTION_MAX_CHARS),
  hashtags: z
    .array(hashtagSchema)
    .max(POST_HASHTAGS_MAX, `Use up to ${POST_HASHTAGS_MAX} hashtags`)
    .transform((tags) => [...new Set(tags)]),
  linkUrl: linkSchema.nullable(),
  firstComment: z.string().trim().max(POST_FIRST_COMMENT_MAX_CHARS).nullable(),
  assetIds: z
    .array(z.string().uuid())
    .min(1, 'Pick a picture or video')
    .max(POST_MEDIA_MAX)
    .refine((ids) => new Set(ids).size === ids.length, 'Each file can be added once'),
  platforms: z
    .array(postPlatformSchema)
    .min(1, 'Pick at least one place to post')
    .transform((platforms) => [...new Set(platforms)]),
};

export const createPostSchema = z
  .object({
    ...contentShape,
    title: contentShape.title.default(''),
    caption: contentShape.caption.default(''),
    hashtags: contentShape.hashtags.default([]),
    linkUrl: contentShape.linkUrl.default(null),
    firstComment: contentShape.firstComment.default(null),
    schedule: z.object(scheduleTimeShape).strict().nullable().default(null),
  })
  .strict();
export type CreatePostInput = z.input<typeof createPostSchema>;
export type CreatePost = z.output<typeof createPostSchema>;

// `version` is the one the editor loaded: a stale edit is refused rather than overwriting.
const versionShape = { version: z.number().int().positive() };

export const updatePostSchema = z.object({ ...contentShape, ...versionShape }).strict();
export type UpdatePostInput = z.input<typeof updatePostSchema>;
export type UpdatePost = z.output<typeof updatePostSchema>;

export const schedulePostSchema = z.object({ ...scheduleTimeShape, ...versionShape }).strict();
export type SchedulePost = z.infer<typeof schedulePostSchema>;

export const postVersionSchema = z.object(versionShape).strict();
export type PostVersion = z.infer<typeof postVersionSchema>;

export const rejectPostSchema = z
  .object({ ...versionShape, note: z.string().trim().max(POST_NOTE_MAX_CHARS).default('') })
  .strict();
export type RejectPostInput = z.input<typeof rejectPostSchema>;
export type RejectPost = z.output<typeof rejectPostSchema>;
