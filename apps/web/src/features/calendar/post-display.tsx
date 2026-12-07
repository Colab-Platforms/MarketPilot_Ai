'use client';

import Image from 'next/image';
import { Check, Clock, PencilLine, TriangleAlert, type LucideIcon } from 'lucide-react';
import type { Post, PostMedia, PostPlatform, PostStatus } from '@marketpilot/contracts';
import { Badge, cn } from '@marketpilot/ui';
import { timeLabel } from './dates';

export const STATUS: Record<PostStatus, { label: string; tone: 'neutral' | 'info' | 'success' | 'warning' | 'danger' }> = {
  ready: { label: 'Ready to schedule', tone: 'neutral' },
  needs_approval: { label: 'Needs approval', tone: 'warning' },
  rejected: { label: 'Not approved', tone: 'danger' },
  scheduled: { label: 'Scheduled', tone: 'info' },
  publishing: { label: 'Publishing', tone: 'info' },
  published: { label: 'Posted', tone: 'success' },
  partial: { label: 'Partly posted', tone: 'warning' },
  failed: { label: 'Failed', tone: 'danger' },
  missed: { label: 'Missed', tone: 'danger' },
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
  if (STATUS[status].tone === 'danger') return 'border-danger bg-danger-subtle';
  return 'border-line bg-surface';
}

export const PLATFORM_LABEL: Record<PostPlatform, string> = { instagram: 'Instagram', facebook: 'Facebook' };
export const FORMAT_LABEL = { image: 'Image', carousel: 'Carousel', reel: 'Reel' } as const;

export function mediaSummary(kinds: (string | undefined)[], max: number): string {
  if (kinds.length === 0) return `Pick up to ${max} images for a carousel, or one video for a reel`;
  if (kinds.includes('video')) return 'Reel · 1 video';
  if (kinds.length === 1) return `Single image · add more for a carousel (up to ${max})`;
  return `Carousel · ${kinds.length} of ${max} images`;
}

export const postName = (post: Post): string =>
  post.title || post.caption.split('\n')[0] || `Untitled ${FORMAT_LABEL[post.format].toLowerCase()}`;

export const isFrozen = (post: Post): boolean => ['publishing', 'published', 'partial'].includes(post.status);

export function StatusBadge({ status }: { status: PostStatus }) {
  return <Badge tone={STATUS[status].tone}>{STATUS[status].label}</Badge>;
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
        <span className="truncate text-label">{postName(post)}</span>
        <span className="truncate text-caption text-ink-secondary">
          {post.time ? `${timeLabel(post.time)} · ` : ''}
          {post.targets.map((t) => PLATFORM_LABEL[t.platform]).join(' + ')} · {FORMAT_LABEL[post.format]}
        </span>
        <span>
          <StatusBadge status={post.status} />
        </span>
      </span>
    </button>
  );
}
