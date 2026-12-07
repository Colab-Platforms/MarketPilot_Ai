'use client';

import { Plus } from 'lucide-react';
import { Button, cn } from '@marketpilot/ui';
import { longDay, shortDay } from './dates';
import { useDayDrop, type DaysProps } from './month-view';
import { PostRow } from './post-display';

function AgendaDay({ day, columns, ...props }: DaysProps & { day: string; columns: boolean }) {
  const posts = props.postsByDay.get(day) ?? [];
  const occasions = props.occasions.get(day) ?? [];
  const drop = useDayDrop(day, day >= props.today, props.onDrop);

  return (
    <li {...drop.props} className={cn('flex min-w-0 flex-col gap-2 rounded-md border border-line bg-surface p-2', drop.over && 'bg-accent-subtle')}>
      <button
        type="button"
        onClick={() => props.onOpenDay(day)}
        aria-label={`Open ${longDay(day)}`}
        className="flex min-h-touch flex-wrap items-center gap-2 rounded-sm px-1 text-left hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span className={cn('text-label', day === props.today && 'text-accent')}>{shortDay(day)}</span>
        {occasions.map((occasion) => (
          <span key={occasion.id} className="text-caption text-highlight-text">
            {occasion.name}
          </span>
        ))}
      </button>
      {posts.map((post) => (
        <PostRow key={post.id} post={post} onOpen={props.onOpenPost} className={columns ? 'lg:flex-col lg:items-start' : undefined} />
      ))}
      {posts.length === 0 && day >= props.today ? (
        <Button variant="ghost" size="sm" onClick={() => props.onOpenDay(day)}>
          <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
          Add
        </Button>
      ) : null}
    </li>
  );
}

// `columns` lays the week side by side on wide screens; otherwise days stack.
export function AgendaView({ columns, ...props }: DaysProps & { columns: boolean }) {
  return (
    <ul className={cn('grid grid-cols-1 gap-2', columns && 'lg:grid-cols-7')} aria-label="Days">
      {props.days.map((day) => (
        <AgendaDay key={day} day={day} columns={columns} {...props} />
      ))}
    </ul>
  );
}
