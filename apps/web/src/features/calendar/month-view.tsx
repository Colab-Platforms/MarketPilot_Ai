'use client';

import { useState, type DragEvent } from 'react';
import type { Occasion, Post } from '@marketpilot/contracts';
import { cn } from '@marketpilot/ui';
import { longDay, timeLabel } from './dates';
import { MediaThumb, STATUS, STATUS_ICON, isFrozen, postCardClasses, postName } from './post-display';

export interface DayHandlers {
  onOpenDay: (day: string) => void;
  onOpenPost: (post: Post) => void;
  // `postId` or `assetId` dragged onto a day.
  onDrop: (day: string, dragged: { postId: string; assetId: string }) => void;
}

export interface DaysProps extends DayHandlers {
  days: string[];
  today: string;
  postsByDay: Map<string, Post[]>;
  occasions: Map<string, Occasion[]>;
}

const WEEKDAYS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
const CHIPS_SHOWN = 2;
const TONE_DOT = { neutral: 'bg-line-strong', info: 'bg-info', success: 'bg-success', warning: 'bg-warning', danger: 'bg-danger' };

export function useDayDrop(day: string, enabled: boolean, onDrop: DayHandlers['onDrop']) {
  const [over, setOver] = useState(false);
  if (!enabled) return { over: false, props: {} };
  return {
    over,
    props: {
      onDragOver: (event: DragEvent) => {
        event.preventDefault();
        setOver(true);
      },
      onDragLeave: () => setOver(false),
      onDrop: (event: DragEvent) => {
        event.preventDefault();
        setOver(false);
        onDrop(day, { postId: event.dataTransfer.getData('text/post'), assetId: event.dataTransfer.getData('text/asset') });
      },
    },
  };
}

function DayCell({ day, month, ...props }: DaysProps & { day: string; month: string }) {
  const posts = props.postsByDay.get(day) ?? [];
  const occasions = props.occasions.get(day) ?? [];
  const drop = useDayDrop(day, day >= props.today, props.onDrop);
  const count = posts.length === 1 ? '1 post' : `${posts.length} posts`;

  return (
    <li
      {...drop.props}
      className={cn(
        'group relative flex h-thumb min-w-0 flex-col gap-1 overflow-hidden border-b border-r border-line p-1 md:h-chart-sm',
        day.startsWith(month) ? 'bg-surface' : 'bg-canvas',
        drop.over && 'bg-accent-subtle',
      )}
    >
      {/* Covers the cell, so a click anywhere that is not a post opens the day. */}
      <button
        type="button"
        onClick={() => props.onOpenDay(day)}
        aria-label={`Open ${longDay(day)}, ${posts.length ? count : 'no posts'}`}
        className="absolute inset-0 hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-accent"
      />
      <span className="pointer-events-none relative flex items-center gap-1">
        <span
          className={cn(
            'inline-flex size-6 shrink-0 items-center justify-center rounded-full text-label',
            day === props.today ? 'bg-accent text-accent-on' : day < props.today ? 'text-ink-tertiary' : 'text-ink',
          )}
        >
          {Number(day.slice(8))}
        </span>
        {occasions[0] ? <span className="truncate text-caption text-highlight-text">{occasions[0].name}</span> : null}
        {day >= props.today ? (
          <span
            className={cn(
              'ml-auto inline-flex size-6 items-center justify-center rounded-full bg-subtle text-ink-secondary',
              day !== props.today && 'opacity-0 group-hover:opacity-100',
            )}
          >
            +
          </span>
        ) : null}
      </span>

      <span className="pointer-events-none relative flex flex-wrap gap-1 md:hidden" aria-hidden="true">
        {posts.slice(0, 4).map((post) => (
          <span key={post.id} className={cn('size-2 rounded-full', TONE_DOT[STATUS[post.status].tone])} />
        ))}
      </span>

      <div className="relative hidden flex-col gap-1 md:flex">
        {posts.slice(0, CHIPS_SHOWN).map((post) => {
          const Icon = STATUS_ICON[post.status];
          return (
            <button
              key={post.id}
              type="button"
              onClick={() => props.onOpenPost(post)}
              draggable={!isFrozen(post)}
              onDragStart={(event) => event.dataTransfer.setData('text/post', post.id)}
              aria-label={`${postName(post)}, ${STATUS[post.status].label}`}
              className={cn(
                'flex h-12 w-full min-w-0 items-center gap-2 rounded-sm border p-1 text-left hover:bg-subtle',
                'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                postCardClasses(post.status),
              )}
            >
              <span className="relative size-8 shrink-0 overflow-hidden rounded-sm bg-muted">
                <MediaThumb media={post.media[0]} />
                <span className="absolute bottom-0 right-0 inline-flex size-4 items-center justify-center rounded-full bg-surface">
                  <Icon className="size-3" strokeWidth={1.5} aria-hidden="true" />
                </span>
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="truncate text-label">{post.time ? timeLabel(post.time) : 'No time'}</span>
                <span className="truncate text-caption text-ink-secondary">{postName(post)}</span>
              </span>
            </button>
          );
        })}
        {posts.length > CHIPS_SHOWN ? (
          <span className="pointer-events-none text-caption text-ink-secondary">+{posts.length - CHIPS_SHOWN} more</span>
        ) : null}
      </div>
    </li>
  );
}

export function MonthView({ month, ...props }: DaysProps & { month: string }) {
  return (
    <div className="overflow-hidden">
      <div className="grid grid-cols-7 border-b border-line bg-subtle" aria-hidden="true">
        {WEEKDAYS.map((name) => (
          <span key={name} className="px-2 py-3 text-caption font-semibold uppercase text-ink-secondary">
            {name}
          </span>
        ))}
      </div>
      <ul className="grid grid-cols-7" aria-label="Days of the month">
        {props.days.map((day) => (
          <DayCell key={day} day={day} month={month} {...props} />
        ))}
      </ul>
    </div>
  );
}
