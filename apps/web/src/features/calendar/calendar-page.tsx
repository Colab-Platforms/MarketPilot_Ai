'use client';

import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronLeft, ChevronRight, Columns3, Inbox, LayoutGrid, List, Plus } from 'lucide-react';
import { POST_MEDIA_MAX, upcomingOccasions, type Occasion, type Post } from '@marketpilot/contracts';
import { Alert, Button, SegmentedControl, Skeleton, cn } from '@marketpilot/ui';
import { PageHeader } from '@/components/page-header';
import { useAuthStore } from '@/lib/auth-store';
import { ListView } from './list-view';
import { WeekView } from './week-view';
import { useCalendar, usePostCommand, useReadyToSchedule } from './calendar-api';
import { FilterPopover, NO_FILTERS, applyFilters, type CalendarFilters } from './calendar-filters';
import type { ComposerSeed } from './composer-form';
import { PlanWeekButton } from '@/features/planner/plan-week-button';
import { ComposerDialog } from './composer-dialog';
import { APPROVE_ROLES, EDIT_ROLES } from './roles';
import { addDays, addMonths, daysFrom, guessToday, mondayOf, monthGrid, useDayFormat } from './dates';
import { DayDialog } from './day-dialog';
import { EmptyCalendar } from './empty-calendar';
import { EmptyWeekHint, firstEmptyWeek } from './empty-week-hint';
import { MonthView, type DaysProps } from './month-view';
import { PostDialog } from './post-dialog';
import { ReadyTray } from './ready-tray';

const VIEW_ICONS = {
  month: <LayoutGrid className="size-4" strokeWidth={1.5} aria-hidden="true" />,
  week: <Columns3 className="size-4" strokeWidth={1.5} aria-hidden="true" />,
  list: <List className="size-4" strokeWidth={1.5} aria-hidden="true" />,
};

type View = keyof typeof VIEW_ICONS;
type Panel = { kind: 'day'; day: string } | { kind: 'post'; post: Post } | { kind: 'compose'; seed: ComposerSeed } | null;

function groupBy<T>(items: T[], key: (item: T) => string | null): Map<string, T[]> {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const group = key(item);
    if (group) groups.set(group, [...(groups.get(group) ?? []), item]);
  }
  return groups;
}

const postPosition = (posts: Post[], post: Post) => ({ index: posts.findIndex((candidate) => candidate.id === post.id), total: posts.length });

export function CalendarPage() {
  const t = useTranslations('calendar.page');
  const { monthLabel, shortDay, weekRange } = useDayFormat();
  const role = useAuthStore((state) => state.context?.role) ?? '';
  const canEdit = EDIT_ROLES.has(role);
  const [view, setView] = useState<View>('month');
  const [anchor, setAnchor] = useState(guessToday);
  const [filters, setFilters] = useState<CalendarFilters>(NO_FILTERS);
  const [showReady, setShowReady] = useState(true);
  const [dismissedWeek, setDismissedWeek] = useState<string | null>(null);
  const [panel, setPanel] = useState<Panel>(null);
  // A link from a finished plan names its first day; the calendar opens on that month.
  const requestedFrom = useSearchParams().get('from');
  useEffect(() => {
    if (requestedFrom && /^\d{4}-\d{2}-\d{2}$/.test(requestedFrom)) {
      setAnchor(requestedFrom);
      setView('month');
    }
  }, [requestedFrom]);
  // A finished carousel links here to be scheduled as one post. The link is read once.
  const requestedAssets = useSearchParams().get('assets');
  useEffect(() => {
    if (!requestedAssets || !canEdit) return;
    setPanel({ kind: 'compose', seed: { assetIds: requestedAssets.split(',').slice(0, POST_MEDIA_MAX) } });
    window.history.replaceState(null, '', '/calendar');
  }, [requestedAssets, canEdit]);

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
  // The post as the calendar holds it now. The panel keeps the post from when it was opened, and a later save
  // changes the version, so the dialog must read the post from the list to act on the version the server has.
  const openPost = panel?.kind === 'post' ? (posts.find((post) => post.id === panel.post.id) ?? panel.post) : null;
  const postsByDay = groupBy(visible, (post) => post.day);
  const occasions = groupBy<Occasion>(upcomingOccasions(from, grid.length - 1), (occasion) => occasion.date);
  const isEmpty = posts.length === 0;
  const neighbour = (day: string, delta: -1 | 1) => grid[grid.indexOf(day) + delta] ?? null;

  const step = (direction: 1 | -1) => setAnchor(view === 'week' ? addDays(anchor, 7 * direction) : addMonths(anchor, direction));
  const compose = (seed: ComposerSeed) => setPanel({ kind: 'compose', seed });

  // A scheduled post keeps its time when dragged; anything without a time opens the form on that day.
  const onDrop: DaysProps['onDrop'] = (day, { postId, assetId }) => {
    if (!canEdit) return;
    if (assetId) return compose({ day, assetId });
    const waiting = ready.data?.posts.find((p) => p.id === postId);
    if (waiting) return compose({ post: waiting, day });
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
  const rangeLabel = view === 'week' ? `${shortDay(from)} – ${shortDay(to)}` : monthLabel(anchor);
  const viewOptions = (Object.keys(VIEW_ICONS) as View[]).map((value) => ({
    value,
    label: t(`views.${value}`),
    icon: VIEW_ICONS[value],
  }));
  const unit = view === 'week' ? 'week' : 'month';
  const emptyWeek = isEmpty ? null : firstEmptyWeek(mondayOf(today) > from ? mondayOf(today) : from, to, new Set(posts.map((p) => p.day ?? '')));
  const readyCount = ready.data ? ready.data.posts.length + ready.data.assets.length : 0;

  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-6">
      <PageHeader
        size="large"
        title={t('title')}
        description={t('description')}
        actions={
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" size="lg" aria-pressed={showReady} aria-controls="ready-tray" onClick={() => setShowReady(!showReady)}>
              <Inbox className="size-4" strokeWidth={1.5} aria-hidden="true" />
              {t('ready')}
              <span className="inline-flex min-w-6 items-center justify-center rounded-full bg-subtle px-2 text-caption">{readyCount}</span>
            </Button>
            <PlanWeekButton />
            {canEdit ? (
              <Button size="lg" onClick={() => compose({})}>
                <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
                {t('schedulePost')}
              </Button>
            ) : null}
          </div>
        }
      />
      {calendar.data && !calendar.data.publishingAvailable ? (
        <Alert tone="info">
          {t('notConnected')}
        </Alert>
      ) : null}
      {move.isError ? <Alert tone="danger">{move.error.message}</Alert> : null}
      {emptyWeek && emptyWeek !== dismissedWeek && view !== 'list' ? (
        <EmptyWeekHint rangeLabel={weekRange(emptyWeek)} onDismiss={() => setDismissedWeek(emptyWeek)} />
      ) : null}

      <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-4">
        <section aria-label={t('plannedAria')} className={cn('min-w-0', showReady ? 'lg:col-span-3' : 'lg:col-span-4')}>
          <div className="overflow-hidden rounded-lg border border-line bg-surface">
            <div className="flex flex-wrap items-center gap-2 p-4">
              <Button variant="secondary" size="lg" aria-label={t('previous', { unit })} onClick={() => step(-1)}>
                <ChevronLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </Button>
              <h2 className="px-2 font-display text-title font-bold" aria-live="polite">
                {rangeLabel}
              </h2>
              <Button variant="secondary" size="lg" aria-label={t('next', { unit })} onClick={() => step(1)}>
                <ChevronRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </Button>
              <Button variant="secondary" size="lg" onClick={() => setAnchor(today)}>
                {t('today')}
              </Button>
              <SegmentedControl label={t('view')} options={viewOptions} value={view} onChange={setView} className="ml-auto h-12" />
              <FilterPopover posts={posts} filters={filters} onChange={setFilters} />
            </div>

            {calendar.isPending ? (
              <div role="status" className="p-4">
                <span className="sr-only">{t('loading')}</span>
                <Skeleton className="h-tile w-full" />
              </div>
            ) : calendar.isError ? (
              <div className="p-4">
                <Alert tone="danger">
                  {t('loadError')}{' '}
                  <button type="button" className="underline underline-offset-2" onClick={() => void calendar.refetch()}>
                    {t('tryAgain')}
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
                  isEmpty ? null : <p className="p-4 text-body text-ink-secondary">{t('noMatch')}</p>
                ) : (
                  <div className="p-4">
                    {view === 'week' ? (
                      <>
                        <div className="hidden lg:block">
                          <WeekView {...days} />
                        </div>
                        <div className="lg:hidden">
                          <ListView {...days} />
                        </div>
                      </>
                    ) : (
                      <ListView {...days} />
                    )}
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
          today={today}
          previousDay={neighbour(panel.day, -1)}
          nextDay={neighbour(panel.day, 1)}
          onStepDay={(day) => setPanel({ kind: 'day', day })}
          posts={postsByDay.get(panel.day) ?? []}
          occasions={occasions.get(panel.day) ?? []}
          canAdd={canEdit}
          past={panel.day < today}
          onAdd={() => compose({ day: panel.day })}
          onOpenPost={days.onOpenPost}
          onClose={() => setPanel((current) => (current?.kind === 'day' ? null : current))}
        />
      ) : null}
      {openPost ? (
        <PostDialog
          key={openPost.id}
          post={openPost}
          position={postPosition(visible, openPost)}
          onStep={(delta) => {
            const next = visible[visible.findIndex((post) => post.id === openPost.id) + delta];
            if (next) setPanel({ kind: 'post', post: next });
          }}
          canEdit={canEdit}
          canApprove={APPROVE_ROLES.has(role)}
          onEdit={() => compose({ post: openPost })}
          onClose={() => setPanel((current) => (current?.kind === 'post' ? null : current))}
        />
      ) : null}
      {panel?.kind === 'compose' ? (
        <ComposerDialog seed={panel.seed} today={today} onClose={() => setPanel(null)} />
      ) : null}
    </div>
  );
}
