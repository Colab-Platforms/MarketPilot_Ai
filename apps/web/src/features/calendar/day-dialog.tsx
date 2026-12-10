'use client';

import { ChevronLeft, ChevronRight, Play, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Occasion, Post } from '@marketpilot/contracts';
import { Button, PanelDialog, cn } from '@marketpilot/ui';
import { useDayFormat } from './dates';
import { MediaThumb, STATUS_ICON, STATUS_TONE, isFrozen, postCardClasses } from './post-display';
import { usePostText } from './post-text';

interface DayDialogProps {
  day: string;
  today: string;
  posts: Post[];
  occasions: Occasion[];
  canAdd: boolean;
  past: boolean;
  // The neighbouring days that are on the calendar being shown; an arrow is off when there is none.
  previousDay: string | null;
  nextDay: string | null;
  onStepDay: (day: string) => void;
  onAdd: () => void;
  onOpenPost: (post: Post) => void;
  onClose: () => void;
}

const STATUS_TEXT = {
  neutral: 'text-ink-secondary',
  info: 'text-ink-secondary',
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
} as const;

function DayPost({ post, onOpen }: { post: Post; onOpen: (post: Post) => void }) {
  const text = usePostText();
  const { timeLabel } = useDayFormat();
  const Icon = STATUS_ICON[post.status];
  return (
    <button
      type="button"
      onClick={() => onOpen(post)}
      draggable={!isFrozen(post)}
      onDragStart={(event) => event.dataTransfer.setData('text/post', post.id)}
      className={cn(
        'flex w-full min-w-0 items-center gap-3 rounded-lg border p-3 text-left',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        postCardClasses(post.status),
      )}
    >
      <span className="relative size-12 shrink-0 overflow-hidden rounded-md bg-muted">
        <MediaThumb media={post.media[0]} />
        {post.format === 'reel' ? (
          <span className="absolute bottom-1 right-1 flex size-5 items-center justify-center rounded-full bg-ink text-surface" aria-hidden="true">
            <Play className="size-2 fill-current" strokeWidth={0} />
          </span>
        ) : null}
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={cn('flex items-center gap-1 text-label font-semibold', STATUS_TEXT[STATUS_TONE[post.status]])}>
          <Icon className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          {post.time ? <span className="tabular-nums">{timeLabel(post.time)}</span> : null}
          <span className="truncate font-medium">· {text.status(post.status)}</span>
        </span>
        <span className="line-clamp-2 text-label">{text.name(post)}</span>
        <span className="truncate text-caption text-ink-secondary">
          {text.platforms(post)} · {text.format(post.format)}
        </span>
      </span>
      <ChevronRight className="size-4 shrink-0 text-ink-tertiary" strokeWidth={1.5} aria-hidden="true" />
    </button>
  );
}

function StepButton({ label, day, onStep, children }: { label: string; day: string | null; onStep: (day: string) => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={!day}
      onClick={() => day && onStep(day)}
      className={cn(
        'inline-flex h-control w-control items-center justify-center rounded-md text-ink-secondary hover:bg-subtle hover:text-ink',
        'disabled:text-ink-tertiary disabled:hover:bg-transparent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
      )}
    >
      {children}
    </button>
  );
}

export function DayDialog({ day, today, posts, occasions, canAdd, past, previousDay, nextDay, onStepDay, onAdd, onOpenPost, onClose }: DayDialogProps) {
  const t = useTranslations('calendar');
  const { longDay } = useDayFormat();
  return (
    <PanelDialog
      title={longDay(day)}
      description={
        <span className="flex items-center gap-2">
          {t('count.posts', { count: posts.length })}
          {day === today ? <span className="rounded-full bg-accent px-2 text-caption font-semibold text-accent-on">{t('page.today')}</span> : null}
        </span>
      }
      actions={
        <div className="flex">
          <StepButton label={t('day.previous')} day={previousDay} onStep={onStepDay}>
            <ChevronLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
          </StepButton>
          <StepButton label={t('day.next')} day={nextDay} onStep={onStepDay}>
            <ChevronRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
          </StepButton>
        </div>
      }
      onClose={onClose}
      footer={
        canAdd && !past ? (
          <Button size="lg" className="w-full" onClick={onAdd}>
            <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {t('day.schedule')}
          </Button>
        ) : past ? (
          <p className="text-center text-label text-ink-secondary">{t('day.pastNote')}</p>
        ) : undefined
      }
    >
      <div className="flex flex-col gap-3 p-4 md:p-6">
        {occasions.map((occasion) => (
          <div key={occasion.id} className="flex flex-col gap-1 rounded-lg border border-line bg-surface p-4">
            <span className="text-caption font-semibold uppercase tracking-wide text-highlight-text">{t('day.festival')}</span>
            <span className="font-display text-heading font-bold">{occasion.name}</span>
            <span className="text-label text-ink-secondary">{occasion.note}</span>
          </div>
        ))}
        {posts.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line-strong px-4 py-6 text-center text-body text-ink-secondary">
            {past ? t('day.nothingPast') : t('day.nothingYet')}
          </p>
        ) : (
          posts.map((post) => <DayPost key={post.id} post={post} onOpen={onOpenPost} />)
        )}
      </div>
    </PanelDialog>
  );
}
