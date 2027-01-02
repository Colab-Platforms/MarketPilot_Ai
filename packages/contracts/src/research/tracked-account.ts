import { z } from 'zod';
import { postFormatSchema } from '../calendar';

export const MAX_TRACKED_ACCOUNTS = 10;
export const TRACKING_WINDOWS = [30, 90] as const;

// Accepts "@name", "name" or a profile link, and yields the bare lower-case handle.
export const instagramHandleSchema = z
  .string()
  .trim()
  .transform((value) =>
    value
      .replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '')
      .replace(/^@/, '')
      .replace(/[/?#].*$/, '')
      .toLowerCase(),
  )
  .pipe(z.string().regex(/^[a-z0-9._]{1,30}$/, 'Enter an Instagram username'));

export const trackAccountSchema = z.object({ username: instagramHandleSchema });
export type TrackAccountInput = z.infer<typeof trackAccountSchema>;

export const trackingQuerySchema = z.object({
  days: z.coerce.number().pipe(z.union([z.literal(30), z.literal(90)])).default(30),
});

export const trackedPostSchema = z.object({
  id: z.string(),
  username: z.string(),
  caption: z.string().nullable(),
  format: postFormatSchema,
  permalink: z.string().url(),
  postedAt: z.string(),
  likes: z.number().nullable(),
  comments: z.number().nullable(),
  views: z.number().nullable(),
});
export type TrackedPost = z.infer<typeof trackedPostSchema>;

export const trackedAccountSchema = z.object({
  id: z.string(),
  username: z.string(),
  name: z.string().nullable(),
  pictureUrl: z.string().nullable(),
  isOwn: z.boolean(),
  checkedAt: z.string().nullable(),
  error: z.string().nullable(),
  followers: z.number().nullable(),
  // Null until there are two daily readings in the window.
  followersGained: z.number().nullable(),
  posts: z.number(),
  postsPerWeek: z.number(),
  averageLikes: z.number().nullable(),
  averageComments: z.number().nullable(),
  // Likes plus comments per post, as a percentage of followers.
  engagementRate: z.number().nullable(),
  formats: z.object({ reel: z.number(), carousel: z.number(), image: z.number() }),
});
export type TrackedAccount = z.infer<typeof trackedAccountSchema>;

export const trackingOverviewSchema = z.object({
  instagramConnected: z.boolean(),
  days: z.number(),
  accounts: z.array(trackedAccountSchema),
  topPosts: z.array(trackedPostSchema),
  // Competitors' post counts by weekday (Monday first) and three-hour slot from 6 am, India time.
  postingGrid: z.array(z.array(z.number())),
});
export type TrackingOverview = z.infer<typeof trackingOverviewSchema>;
