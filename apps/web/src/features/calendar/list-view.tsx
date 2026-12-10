'use client';

import { Play, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { Occasion, Post } from '@marketpilot/contracts';
import { cn } from '@marketpilot/ui';
import { useDayFormat } from './dates';
import { useDayDrop, type DaysProps } from './month-view';
import { PlatformIcons } from './platform-icons';
import { MediaThumb, isFrozen } from './post-display';
import { StatusPill } from './status-pill';
import { usePostText } from './post-text';

type Entry = { kind: 'day'; day: string } | { kind: 'gap'; from: string; to: string };

// Days with something on them stand alone; runs of empty days from today on collapse into one "nothing planned" row.
function entriesFor({ days, today, postsByDay, occasions }: DaysProps): Entry[] {
  const entries: Entry[] = [];
  for (const day of days) {
    const hasContent = postsByDay.has(day) || (day >= today && occasions.has(day));
    const last = entries[entries.length - 1];
    if (hasContent) entries.push({ kind: 'day', day });
    else if (last?.kind === 'gap') last.to = day;
    else entries.push({ kind: 'gap', from: day, to: day });
  }
  return entries;
}

function ListPost({ post, onOpen }: { post: Post; onOpen: (post: Post) => void }) {
  const text = usePostText();
  const { timeLabel } = useDayFormat();
  return (
    <button
      type="button"
      onClick={() => onOpen(post)}
      draggable={!isFrozen(post)}
      onDragStart={(event) => event.dataTransfer.setData('text/post', post.id)}
      className={cn(
        'flex w-full min-w-0 items-center gap-3 rounded-lg border border-line bg-surface p-3 text-left',
        'hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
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
        <span className="line-clamp-2 text-heading">{text.name(post)}</span>
        <span className="flex items-center gap-2 text-label text-ink-secondary">
          {post.time ? <span className="font-semibold tabular-nums text-ink-secondary">{timeLabel(post.time)}</span> : null}
          <span aria-hidden="true">·</span>
          <PlatformIcons post={post} />
          <span aria-hidden="true">·</span>
          <span>{text.format(post.format)}</span>
        </span>
      </span>
      <StatusPill status={post.status} />
    </button>
  );
}

function AddRow({ label, hint, onClick }: { label: string; hint?: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex min-h-touch w-full items-center gap-2 rounded-lg border border-dashed border-line-strong px-4 text-label text-accent',
        'hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
      )}
    >
      <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
      {label}
      {hint ? <span className="font-normal text-ink-secondary">· {hint}</span> : null}
    </button>
  );
}

function OccasionMark({ occasion }: { occasion: Occasion }) {
  return <span className="truncate text-caption font-semibold text-highlight-text">{occasion.name}</span>;
}

function ListDay({ day, ...props }: DaysProps & { day: string }) {
  const t = useTranslations('calendar.agenda');
  const today = useTranslations('calendar.page')('today');
  const { longDay } = useDayFormat();
  const posts = props.postsByDay.get(day) ?? [];
  const drop = useDayDrop(day, day >= props.today, props.onDrop);
  return (
    <li {...drop.props} className={cn('flex flex-col gap-2 rounded-lg', drop.over && 'bg-accent-subtle')}>
      <div className="flex items-center gap-3 px-1 pt-4">
        <h3 className={cn('text-label font-bold', day === props.today ? 'text-ink' : 'text-accent')}>{longDay(day)}</h3>
        {day === props.today ? <span className="rounded-full bg-accent px-2 text-caption font-semibold text-accent-on">{today}</span> : null}
        {(props.occasions.get(day) ?? []).map((occasion) => (
          <OccasionMark key={occasion.id} occasion={occasion} />
        ))}
      </div>
      {posts.map((post) => (
        <ListPost key={post.id} post={post} onOpen={props.onOpenPost} />
      ))}
      {posts.length === 0 ? <AddRow label={t('addPost')} onClick={() => props.onOpenDay(day)} /> : null}
    </li>
  );
}

export function ListView(props: DaysProps) {
  const t = useTranslations('calendar.agenda');
  const { dayRange } = useDayFormat();
  return (
    <ol aria-label={t('days')} className="flex flex-col gap-2">
      {entriesFor(props).map((entry) =>
        entry.kind === 'day' ? (
          <ListDay key={entry.day} day={entry.day} {...props} />
        ) : (
          <li key={entry.from} className="flex flex-wrap items-center gap-x-3 rounded-lg border border-dashed border-line-strong py-1 pl-4 pr-2">
            <p className="flex-1 text-body text-ink-secondary">
              <b className="font-semibold text-ink">{dayRange(entry.from, entry.to)}</b> · {t('nothingPlanned')}
            </p>
            <button
              type="button"
              onClick={() => props.onOpenDay(entry.from)}
              className="inline-flex min-h-touch items-center gap-2 rounded-md px-3 text-label text-accent hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
              {t('addPost')}
            </button>
          </li>
        ),
      )}
    </ol>
  );
}
