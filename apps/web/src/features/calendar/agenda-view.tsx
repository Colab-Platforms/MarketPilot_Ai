'use client';

import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button, cn } from '@marketpilot/ui';
import { useDayFormat } from './dates';
import { useDayDrop, type DaysProps } from './month-view';
import { PostRow } from './post-display';

function AgendaDay({ day, columns, ...props }: DaysProps & { day: string; columns: boolean }) {
  const t = useTranslations('calendar.agenda');
  const { longDay, shortDay } = useDayFormat();
  const posts = props.postsByDay.get(day) ?? [];
  const occasions = props.occasions.get(day) ?? [];
  const drop = useDayDrop(day, day >= props.today, props.onDrop);

  return (
    <li {...drop.props} className={cn('flex min-w-0 flex-col gap-2 rounded-md border border-line bg-surface p-2', drop.over && 'bg-accent-subtle')}>
      <button
        type="button"
        onClick={() => props.onOpenDay(day)}
        aria-label={t('open', { day: longDay(day) })}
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
          {t('add')}
        </Button>
      ) : null}
    </li>
  );
}

// `columns` lays the week side by side on wide screens; otherwise days stack.
export function AgendaView({ columns, ...props }: DaysProps & { columns: boolean }) {
  const t = useTranslations('calendar.agenda');
  return (
    <ul className={cn('grid grid-cols-1 gap-2', columns && 'lg:grid-cols-7')} aria-label={t('days')}>
      {props.days.map((day) => (
        <AgendaDay key={day} day={day} columns={columns} {...props} />
      ))}
    </ul>
  );
}
