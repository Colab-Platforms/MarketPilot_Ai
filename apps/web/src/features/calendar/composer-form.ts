import {
  createPostSchema,
  updatePostSchema,
  type Post,
  type PostPlatform,
} from '@marketpilot/contracts';
import type { PostCommand } from './calendar-api';

export interface ComposerSeed {
  post?: Post;
  day?: string;
  assetId?: string;
  // Several pictures at once, in slide order.
  assetIds?: string[];
}

export interface ComposerValues {
  assetIds: string[];
  platforms: PostPlatform[];
  title: string;
  caption: string;
  hashtags: string;
  linkUrl: string;
  firstComment: string;
  day: string;
  time: string;
}

export function initialValues({ post, day, assetId, assetIds }: ComposerSeed): ComposerValues {
  return {
    assetIds: post?.media.map((m) => m.assetId) ?? assetIds ?? (assetId ? [assetId] : []),
    platforms: post?.targets.map((t) => t.platform) ?? ['instagram'],
    title: post?.title ?? '',
    caption: post?.caption ?? '',
    hashtags: post?.hashtags.map((tag) => `#${tag}`).join(' ') ?? '',
    linkUrl: post?.linkUrl ?? '',
    firstComment: post?.firstComment ?? '',
    day: day ?? post?.day ?? '',
    time: post?.time ?? '18:00',
  };
}

const contentOf = (values: ComposerValues) => ({
  assetIds: values.assetIds,
  platforms: values.platforms,
  title: values.title,
  caption: values.caption,
  hashtags: values.hashtags.split(/[\s,]+/).filter(Boolean),
  linkUrl: values.linkUrl.trim() || null,
  firstComment: values.firstComment.trim() || null,
});

export type Built = { command: PostCommand } | { errors: Record<string, string> };

// Validates with the same schemas the API uses, and sends only what changed: moving the
// time alone must not touch the content, or the post would need approving again.
export function buildCommand(
  values: ComposerValues,
  post: Post | undefined,
  idempotencyKey: string,
  dayRequiredMessage: string,
): Built {
  if (post?.day && !values.day) return { errors: { day: dayRequiredMessage } };
  const schedule = values.day ? { day: values.day, time: values.time } : null;
  const content = contentOf(values);
  const parsed = post
    ? updatePostSchema.safeParse({ ...content, version: post.version })
    : createPostSchema.safeParse({ ...content, schedule });

  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const issue of parsed.error.issues) errors[String(issue.path[0] ?? '_')] ??= issue.message;
    return { errors };
  }
  if (!post) return { command: { type: 'create', body: { ...content, schedule }, idempotencyKey } };

  const before = JSON.stringify(contentOf(initialValues({ post })));
  const changed = JSON.stringify(content) !== before;
  const moved = schedule !== null && (schedule.day !== post.day || schedule.time !== post.time);
  return {
    command: {
      type: 'save',
      post,
      content: changed ? { ...content, version: post.version } : null,
      schedule: moved ? schedule : null,
    },
  };
}
