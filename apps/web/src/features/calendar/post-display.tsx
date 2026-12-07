'use client';

import Image from 'next/image';
import { Check, Clock, PencilLine, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { Post, PostMedia, PostStatus } from '@marketpilot/contracts';
import { Badge, cn } from '@marketpilot/ui';
import { useDayFormat } from './dates';
import { usePostText } from './post-text';

export const STATUS_TONE: Record<PostStatus, 'neutral' | 'info' | 'success' | 'warning' | 'danger'> = {
  ready: 'neutral',
  needs_approval: 'warning',
  rejected: 'danger',
  scheduled: 'info',
  publishing: 'info',
  published: 'success',
  partial: 'warning',
  failed: 'danger',
  missed: 'danger',
};

export const STATUS_ICON: Record<PostStatus, LucideIcon> = {
  ready: Clock,
  needs_approval: PencilLine,
  rejected: TriangleAlert,
  scheduled: Clock,
  publishing: Clock,
  published: Check,
  partial: TriangleAlert,
  failed: TriangleAlert,
  missed: TriangleAlert,
};

// Cards on the calendar: an approval that is waiting is dashed, anything that did not go out is red.
export function postCardClasses(status: PostStatus): string {
  if (status === 'needs_approval') return 'border-dashed border-warning bg-warning-subtle';
  if (STATUS_TONE[status] === 'danger') return 'border-danger bg-danger-subtle';
  return 'border-line bg-surface';
}

export const isFrozen = (post: Post): boolean => ['publishing', 'published', 'partial'].includes(post.status);

export function StatusBadge({ status }: { status: PostStatus }) {
  const text = usePostText();
  return <Badge tone={STATUS_TONE[status]}>{text.status(status)}</Badge>;
}

// The parent sets the size and must be `relative`.
export function MediaThumb({ media }: { media: PostMedia | undefined }) {
  if (!media) return null;
  if (media.kind === 'video') {
    return <video src={`${media.url}#t=0.1`} preload="metadata" muted playsInline aria-hidden="true" tabIndex={-1} className="size-full object-cover" />;
  }
  return <Image src={media.url} alt="" fill unoptimized sizes="25vw" className="object-cover" />;
}

export function PostRow({ post, onOpen, className }: { post: Post; onOpen: (post: Post) => void; className?: string }) {
  const text = usePostText();
  const { timeLabel } = useDayFormat();
  return (
    <button
      type="button"
      onClick={() => onOpen(post)}
      draggable={!isFrozen(post)}
      onDragStart={(event) => event.dataTransfer.setData('text/post', post.id)}
      className={cn(
        'flex w-full min-w-0 items-center gap-3 rounded-md border border-line bg-surface p-2 text-left',
        'hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        className,
      )}
    >
      <span className="relative size-12 shrink-0 overflow-hidden rounded-sm bg-muted">
        <MediaThumb media={post.media[0]} />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate text-label">{text.name(post)}</span>
        <span className="truncate text-caption text-ink-secondary">
          {post.time ? `${timeLabel(post.time)} · ` : ''}
          {text.platforms(post)} · {text.format(post.format)}
        </span>
        <span>
          <StatusBadge status={post.status} />
        </span>
      </span>
    </button>
  );
}
