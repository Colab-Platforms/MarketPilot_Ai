'use client';

import { Play, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Post } from '@marketpilot/contracts';
import { cn } from '@marketpilot/ui';
import { useDayFormat } from './dates';
import { PlatformIcons } from './platform-icons';
import { useDayDrop, type DaysProps } from './month-view';
import { MediaThumb, isFrozen, postCardClasses } from './post-display';
import { usePostText } from './post-text';
import { StatusPill } from './status-pill';

function WeekPost({ post, onOpen }: { post: Post; onOpen: (post: Post) => void }) {
  const text = usePostText();
  const { timeLabel } = useDayFormat();
  return (
    <button
      type="button"
      onClick={() => onOpen(post)}
      draggable={!isFrozen(post)}
      onDragStart={(event) => event.dataTransfer.setData('text/post', post.id)}
      className={cn(
        'flex w-full min-w-0 flex-col gap-2 rounded-lg border p-2 text-left shadow-1',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        postCardClasses(post.status),
      )}
    >
      <span className="relative block aspect-portrait w-full overflow-hidden rounded-md bg-muted">
        <MediaThumb media={post.media[0]} />
        <span className="absolute left-2 right-10 top-2 flex">
          <StatusPill status={post.status} overlay />
        </span>
        {post.format === 'reel' ? (
          <span
            className="absolute right-2 top-2 flex size-6 items-center justify-center rounded-full bg-ink text-surface"
            aria-hidden="true"
          >
            <Play className="size-2 fill-current" strokeWidth={0} />
          </span>
        ) : null}
      </span>
      <span className="flex items-center justify-between gap-2 px-1">
        <span className="text-heading tabular-nums">{post.time ? timeLabel(post.time) : ''}</span>
        <PlatformIcons post={post} className="text-ink-tertiary" />
      </span>
      <span className="line-clamp-2 px-1 pb-1 text-body">{text.name(post)}</span>
    </button>
  );
}

function WeekDay({ day, index, ...props }: DaysProps & { day: string; index: number }) {
  const t = useTranslations('calendar.agenda');
  const tDay = useTranslations('calendar.day');
  const { weekdayNames, longDay } = useDayFormat();
  const posts = props.postsByDay.get(day) ?? [];
  const occasions = props.occasions.get(day) ?? [];
  const isToday = day === props.today;
  const drop = useDayDrop(day, day >= props.today, props.onDrop);
  return (
    <li {...drop.props} title={day < props.today ? tDay('pastNote') : undefined} className={cn('flex min-w-0 flex-col', day < props.today && 'bg-subtle', drop.over && 'bg-accent-subtle')}>
      <button
        type="button"
        onClick={() => props.onOpenDay(day)}
        aria-label={t('open', { day: longDay(day) })}
        className="flex w-full flex-col items-start gap-1 border-y border-line px-3 py-3 text-left hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
      >
        <span className="text-caption font-semibold uppercase tracking-wide text-ink-tertiary">
          {weekdayNames[index]}
        </span>
        <span
          className={cn(
            'flex h-8 min-w-8 items-center justify-center rounded-full px-2 font-display text-title font-bold tabular-nums',
            isToday && 'bg-accent text-accent-on',
          )}
        >
          {Number(day.slice(8))}
        </span>
        {occasions.map((occasion) => (
          <span
            key={occasion.id}
            className="truncate text-caption font-semibold text-highlight-text"
          >
            {occasion.name}
          </span>
        ))}
      </button>
      <div className="flex flex-1 flex-col gap-3 p-2">
        {posts.map((post) => (
          <WeekPost key={post.id} post={post} onOpen={props.onOpenPost} />
        ))}
        {day >= props.today ? (
          <button
            type="button"
            onClick={() => props.onOpenDay(day)}
            className={cn(
              'flex min-h-touch items-center justify-center gap-1 rounded-lg border border-dashed border-line-strong px-2 text-label text-accent',
              'hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
            )}
          >
            <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {t('addPost')}
          </button>
        ) : null}
      </div>
    </li>
  );
}

// Seven columns on wide screens; the caller shows the list instead on narrow ones.
export function WeekView(props: DaysProps) {
  const t = useTranslations('calendar.agenda');
  return (
    <ol
      aria-label={t('days')}
      className="grid grid-cols-7 divide-x divide-line border-b border-line"
    >
      {props.days.map((day, index) => (
        <WeekDay key={day} day={day} index={index} {...props} />
      ))}
    </ol>
  );
}
