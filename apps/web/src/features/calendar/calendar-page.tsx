'use client';

import { useState } from 'react';
import { ChevronLeft, ChevronRight, Columns3, Inbox, LayoutGrid, List, ListFilter, Plus } from 'lucide-react';
import { upcomingOccasions, type Occasion, type Post } from '@marketpilot/contracts';
import { Alert, Button, SegmentedControl, Skeleton, cn } from '@marketpilot/ui';
import { PageHeader } from '@/components/page-header';
import { useAuthStore } from '@/lib/auth-store';
import { AgendaView } from './agenda-view';
import { useCalendar, usePostCommand, useReadyToSchedule } from './calendar-api';
import { FilterPanel, NO_FILTERS, StatusChips, activeFilterCount, applyFilters, type CalendarFilters } from './calendar-filters';
import type { ComposerSeed } from './composer-form';
import { ComposerDialog } from './composer-dialog';
import { addDays, addMonths, daysFrom, guessToday, mondayOf, monthGrid, monthLabel, shortDay, weekRange } from './dates';
import { DayDialog } from './day-dialog';
import { EmptyCalendar } from './empty-calendar';
import { EmptyWeekHint, firstEmptyWeek } from './empty-week-hint';
import { MonthView, type DaysProps } from './month-view';
import { PostDialog } from './post-dialog';
import { ReadyTray } from './ready-tray';

const EDIT_ROLES = new Set(['owner', 'admin', 'manager', 'creator']);
const APPROVE_ROLES = new Set(['owner', 'admin', 'manager', 'approver']);
const VIEWS = [
  { value: 'month', label: 'Month', icon: <LayoutGrid className="size-4" strokeWidth={1.5} aria-hidden="true" /> },
  { value: 'week', label: 'Week', icon: <Columns3 className="size-4" strokeWidth={1.5} aria-hidden="true" /> },
  { value: 'list', label: 'List', icon: <List className="size-4" strokeWidth={1.5} aria-hidden="true" /> },
] as const;

type View = (typeof VIEWS)[number]['value'];
type Panel = { kind: 'day'; day: string } | { kind: 'post'; post: Post } | { kind: 'compose'; seed: ComposerSeed } | null;

function groupBy<T>(items: T[], key: (item: T) => string | null): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = key(item);
    if (group) groups.set(group, [...(groups.get(group) ?? []), item]);
  }
  return groups;
}

export function CalendarPage() {
  const role = useAuthStore((state) => state.context?.role) ?? '';
  const canEdit = EDIT_ROLES.has(role);
  const [view, setView] = useState<View>('month');
  const [anchor, setAnchor] = useState(guessToday);
  const [filters, setFilters] = useState<CalendarFilters>(NO_FILTERS);
  const [showReady, setShowReady] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const [dismissedWeek, setDismissedWeek] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);

  const month = anchor.slice(0, 7);
  const grid = view === 'week' ? daysFrom(mondayOf(anchor), 7) : monthGrid(anchor);
  const from = grid[0]!;
  const to = grid[grid.length - 1]!;
  const calendar = useCalendar(from, to);
  const move = usePostCommand();
  const ready = useReadyToSchedule();

  const today = calendar.data?.today ?? guessToday();
  const posts = calendar.data?.posts ?? [];
  const visible = applyFilters(posts, filters);
  const postsByDay = groupBy(visible, (post) => post.day);
  const occasions = groupBy<Occasion>(upcomingOccasions(from, grid.length - 1), (occasion) => occasion.date);
  const isEmpty = posts.length === 0;

  const step = (direction: 1 | -1) => setAnchor(view === 'week' ? addDays(anchor, 7 * direction) : addMonths(anchor, direction));
  const compose = (seed: ComposerSeed) => setPanel({ kind: 'compose', seed });

  // A scheduled post keeps its time when dragged; anything without a time opens the form on that day.
  const onDrop: DaysProps['onDrop'] = (day, { postId, assetId }) => {
    if (!canEdit) return;
    if (assetId) return compose({ day, assetId });
    const post = posts.find((p) => p.id === postId);
    if (post?.time && post.day !== day) move.mutate({ type: 'save', post, content: null, schedule: { day, time: post.time } });
  };

  const days: DaysProps = {
    days: view === 'list' ? grid.filter((day) => day.startsWith(month) && (postsByDay.has(day) || day >= today)) : grid,
    today,
    postsByDay,
    occasions,
    onDrop,
    onOpenDay: (day) => setPanel({ kind: 'day', day }),
    onOpenPost: (post) => setPanel({ kind: 'post', post }),
  };
  const label = view === 'week' ? `${shortDay(from)} – ${shortDay(to)}` : monthLabel(anchor);
  const unit = view === 'week' ? 'week' : 'month';
  const emptyWeek = isEmpty ? null : firstEmptyWeek(mondayOf(today) > from ? mondayOf(today) : from, to, new Set(posts.map((p) => p.day ?? '')));
  const readyCount = ready.data ? ready.data.posts.length + ready.data.assets.length : 0;

  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-6">
      <PageHeader
        size="large"
        title="Calendar"
        description="Everything you've posted and planned, day by day. Open any post to approve, move or edit it."
        actions={
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" size="lg" aria-pressed={showReady} aria-controls="ready-tray" onClick={() => setShowReady(!showReady)}>
              <Inbox className="size-4" strokeWidth={1.5} aria-hidden="true" />
              Ready to schedule
              <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-subtle px-2 text-caption">{readyCount}</span>
            </Button>
            {canEdit ? (
              <Button size="lg" onClick={() => compose({})}>
                <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
                Schedule a post
              </Button>
            ) : null}
          </div>
        }
      />
      {calendar.data && !calendar.data.publishingAvailable ? (
        <Alert tone="info">
          Instagram and Facebook are not connected yet. You can plan and approve, but nothing goes out by itself.
        </Alert>
      ) : null}
      {move.isError ? <Alert tone="danger">{move.error.message}</Alert> : null}
      {emptyWeek && emptyWeek !== dismissedWeek && view !== 'list' ? (
        <EmptyWeekHint rangeLabel={weekRange(emptyWeek)} onDismiss={() => setDismissedWeek(emptyWeek)} />
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-4">
        <section aria-label="Planned posts" className={cn('min-w-0', showReady ? 'lg:col-span-3' : 'lg:col-span-4')}>
          <div className="overflow-hidden rounded-lg border border-line bg-surface">
            <div className="flex flex-wrap items-center gap-2 p-4">
              <Button variant="secondary" size="lg" aria-label={`Previous ${unit}`} onClick={() => step(-1)}>
                <ChevronLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </Button>
              <h2 className="px-2 font-display text-title font-bold" aria-live="polite">
                {label}
              </h2>
              <Button variant="secondary" size="lg" aria-label={`Next ${unit}`} onClick={() => step(1)}>
                <ChevronRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </Button>
              <Button variant="secondary" size="lg" onClick={() => setAnchor(today)}>
                Today
              </Button>
              <SegmentedControl label="View" options={VIEWS} value={view} onChange={setView} className="ml-auto" />
              <Button
                variant="secondary"
                size="lg"
                aria-expanded={filtersOpen}
                aria-controls="calendar-filters"
                onClick={() => setFiltersOpen(!filtersOpen)}
              >
                <ListFilter className="size-4" strokeWidth={1.5} aria-hidden="true" />
                Filter{activeFilterCount(filters) > 0 ? ` (${activeFilterCount(filters)})` : ''}
              </Button>
            </div>
            {filtersOpen ? <FilterPanel posts={posts} filters={filters} onChange={setFilters} /> : null}
            {!isEmpty ? (
              <div className="border-t border-line px-4 py-3">
                <StatusChips posts={posts} filters={filters} onChange={setFilters} />
              </div>
            ) : null}

            {calendar.isPending ? (
              <div role="status" className="p-4">
                <span className="sr-only">Loading your calendar</span>
                <Skeleton className="h-tile w-full" />
              </div>
            ) : calendar.isError ? (
              <div className="p-4">
                <Alert tone="danger">
                  We could not load your calendar.{' '}
                  <button type="button" className="underline underline-offset-2" onClick={() => void calendar.refetch()}>
                    Try again
                  </button>
                </Alert>
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {isEmpty ? (
                  <div className="p-4">
                    <EmptyCalendar canEdit={canEdit} onSchedule={() => compose({})} />
                  </div>
                ) : null}
                {view === 'month' ? (
                  <MonthView month={month} {...days} />
                ) : days.days.length === 0 ? (
                  isEmpty ? null : <p className="p-4 text-body text-ink-secondary">No posts match these filters.</p>
                ) : (
                  <div className="p-4">
                    <AgendaView columns={view === 'week'} {...days} />
                  </div>
                )}
              </div>
            )}
          </div>
        </section>
        {showReady ? (
          <div id="ready-tray">
            <ReadyTray onOpenPost={days.onOpenPost} onPickAsset={(assetId) => canEdit && compose({ assetId })} />
          </div>
        ) : null}
      </div>

      {panel?.kind === 'day' ? (
        <DayDialog
          day={panel.day}
          posts={postsByDay.get(panel.day) ?? []}
          occasions={occasions.get(panel.day) ?? []}
          canAdd={canEdit}
          past={panel.day < today}
          onAdd={() => compose({ day: panel.day })}
          onOpenPost={days.onOpenPost}
          onClose={() => setPanel((current) => (current?.kind === 'day' ? null : current))}
        />
      ) : null}
      {panel?.kind === 'post' ? (
        <PostDialog
          key={panel.post.id}
          post={panel.post}
          canEdit={canEdit}
          canApprove={APPROVE_ROLES.has(role)}
          onEdit={() => compose({ post: panel.post })}
          onClose={() => setPanel((current) => (current?.kind === 'post' ? null : current))}
        />
      ) : null}
      {panel?.kind === 'compose' ? (
        <ComposerDialog seed={panel.seed} today={today} onClose={() => setPanel(null)} />
      ) : null}
    </div>
  );
}
