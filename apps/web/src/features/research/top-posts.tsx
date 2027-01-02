'use client';

import { useFormatter, useTranslations } from 'next-intl';
import { ExternalLink } from 'lucide-react';
import type { TrackedPost } from '@marketpilot/contracts';
import { Badge } from '@marketpilot/ui';

export function TopPosts({ posts }: { posts: TrackedPost[] }) {
  const t = useTranslations('research.posts');
  const format = useFormatter();
  if (posts.length === 0) return <p className="text-body text-ink-secondary">{t('empty')}</p>;
  return (
    <ul className="grid gap-3 md:grid-cols-2">
      {posts.map((post) => (
        <li key={post.id} className="flex min-w-0 flex-col gap-2 rounded-md border border-line p-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge>{t(post.format)}</Badge>
            <span className="text-caption text-ink-secondary">
              @{post.username} · {format.dateTime(new Date(post.postedAt), { dateStyle: 'medium' })}
            </span>
          </div>
          <p className="line-clamp-3 break-words text-body text-ink">{post.caption ?? t('noCaption')}</p>
          <div className="mt-auto flex flex-wrap items-center justify-between gap-2">
            <span className="text-caption text-ink-secondary">
              {post.likes === null ? t('likesHidden') : t('likes', { count: post.likes })} ·{' '}
              {t('comments', { count: post.comments ?? 0 })}
            </span>
            <a
              href={post.permalink}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-label text-accent underline-offset-2 hover:underline"
            >
              {t('view')}
              <ExternalLink className="size-4" strokeWidth={1.5} aria-hidden="true" />
            </a>
          </div>
        </li>
      ))}
    </ul>
  );
}
