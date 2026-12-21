import type { Prisma } from '@prisma/client';
import type { Post, PostMedia } from '@marketpilot/contracts';
import { postStatus } from './post-rules';
import { toLocal } from './zoned-time';

export const postInclude = {
  media: { orderBy: { position: 'asc' }, include: { asset: { select: { kind: true, url: true } } } },
  targets: { orderBy: { platform: 'asc' }, include: { metric: true } },
} satisfies Prisma.PostInclude;

export type PostRow = Prisma.PostGetPayload<{ include: typeof postInclude }>;

export function toPostMedia(asset: { id: string; kind: PostMedia['kind']; url: string }): PostMedia {
  return { assetId: asset.id, kind: asset.kind, url: asset.url };
}

export function toPost(row: PostRow, now = new Date()): Post {
  const local = row.scheduledAt ? toLocal(row.scheduledAt, row.timeZone) : null;
  return {
    id: row.id,
    version: row.version,
    format: row.format,
    title: row.title,
    caption: row.caption,
    hashtags: row.hashtags,
    linkUrl: row.linkUrl,
    firstComment: row.firstComment,
    day: local?.day ?? null,
    time: local?.time ?? null,
    approval: row.approval,
    rejectionNote: row.rejectionNote,
    status: postStatus(row, now),
    media: row.media.map((m) => toPostMedia({ id: m.assetId, ...m.asset })),
    targets: row.targets.map((t) => ({
      platform: t.platform,
      status: t.status,
      permalink: t.permalink,
      errorMessage: t.errorMessage,
      metrics: t.metric
        ? {
            likes: t.metric.likes,
            comments: t.metric.comments,
            shares: t.metric.shares,
            saves: t.metric.saves,
            reach: t.metric.reach,
            views: t.metric.views,
            fetchedAt: t.metric.fetchedAt.toISOString(),
          }
        : null,
    })),
  };
}
