import { ArrowRight, Check } from 'lucide-react';
import { cn } from '@marketpilot/ui';
import type { PendingApproval, UpcomingPost } from './dashboard-types';
import { greetingFor } from './format';

type Scene = 'morning' | 'day' | 'evening' | 'night';

function sceneAt(date: Date): Scene {
  const hour = date.getHours();
  if (hour >= 5 && hour < 12) return 'morning';
  if (hour >= 12 && hour < 17) return 'day';
  if (hour >= 17 && hour < 20) return 'evening';
  return 'night';
}

// [left %, top %, size px, opacity]
const STARS: [number, number, number, number][] = [
  [50, 10, 3, 0.8], [55, 26, 2, 0.5], [60, 6, 3, 0.6], [66, 18, 2, 0.7], [72, 30, 3, 0.6], [78, 8, 4, 0.9],
  [83, 22, 2, 0.5], [88, 12, 3, 0.7], [86, 40, 2, 0.6], [97, 6, 3, 0.8], [8, 5, 2, 0.6], [20, 7, 3, 0.7],
  [34, 4, 2, 0.5], [44, 8, 3, 0.6],
];

const longDate = new Intl.DateTimeFormat('en-IN', { weekday: 'long', day: 'numeric', month: 'long' });
const shortDay = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });

const sameDay = (a: Date, b: Date) =>
  a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

interface HomeHeroProps {
  firstName?: string;
  now: Date;
  approvals: PendingApproval[];
  approved: ReadonlySet<string>;
  upNext: UpcomingPost[];
}

export function HomeHero({ firstName, now, approvals, approved, upNext }: HomeHeroProps) {
  const scene = sceneAt(now);
  const waiting = approvals.filter((a) => !approved.has(a.id)).length;
  const weekEnd = new Date(now);
  weekEnd.setDate(weekEnd.getDate() + 7);
  const scheduled = upNext.filter((p) => p.scheduledFor < weekEnd).length + (approvals.length - waiting);

  const body =
    waiting > 0
      ? `${plural(waiting, 'draft needs', 'drafts need')} your OK before ${waiting === 1 ? 'it goes' : 'they go'} out. ${plural(scheduled, 'post is', 'posts are')} scheduled and will go out on their own.`
      : `You're all set. All ${plural(scheduled, 'post', 'posts')} for the next 7 days are scheduled and will go out on their own.`;

  const days = Array.from({ length: 7 }, (_, i) => {
    const date = new Date(now);
    date.setDate(date.getDate() + i);
    const marks = [
      ...upNext.filter((p) => sameDay(p.scheduledFor, date)).map(() => 'scheduled' as const),
      ...approvals
        .filter((a) => sameDay(a.proposedFor, date))
        .map((a) => (approved.has(a.id) ? ('scheduled' as const) : ('draft' as const))),
    ];
    return { date, today: i === 0, marks };
  });

  return (
    <section
      aria-labelledby="hero-title"
      data-scene={scene}
      className="db-hero relative flex flex-col gap-5 overflow-hidden lg:flex-row lg:items-end rounded-2xl px-4 pb-5 pt-5 text-scene-ink md:gap-8 md:px-8 md:pb-12 md:pt-8 lg:px-12"
    >
      {scene === 'night' ? (
        <>
          {STARS.map(([x, y, size, opacity]) => (
            <span
              key={`${x}-${y}`}
              aria-hidden="true"
              className="db-star"
              style={{ left: `${x}%`, top: `${y}%`, width: size, height: size, opacity }}
            />
          ))}
          <span aria-hidden="true" className="db-moon" />
        </>
      ) : (
        <span aria-hidden="true" className="db-sun" />
      )}
      <svg
        viewBox="0 0 1200 200"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-32 w-full md:h-40"
      >
        <path className="db-hill-1" d="M0 120 C160 60 300 80 460 110 C620 140 760 50 920 70 C1060 88 1140 70 1200 76 V200 H0Z" />
        <path className="db-hill-2" d="M0 160 C200 118 380 140 560 150 C760 160 920 116 1200 140 V200 H0Z" />
      </svg>

      <div className="relative flex min-w-0 flex-col items-start gap-3 lg:flex-1">
        <span className="text-body font-semibold text-scene-muted">{longDate.format(now)}</span>
        <h1 id="hero-title" className="font-display text-display font-bold md:text-stat">
          {greetingFor(now)}
          {firstName ? `, ${firstName}` : ''}
        </h1>
        <p className="max-w-prose text-body md:text-lead">{body}</p>
        {waiting > 0 ? (
          <a
            href="#approve"
            className="mt-1 inline-flex h-control-xl w-full items-center justify-center gap-2 rounded-lg bg-scene-ink px-6 text-heading text-scene-on transition-opacity duration-fast hover:opacity-90 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-highlight focus-visible:ring-offset-2 md:mt-3 md:w-auto"
          >
            Review {plural(waiting, 'draft', 'drafts')}
            <ArrowRight className="size-5" strokeWidth={2} aria-hidden="true" />
          </a>
        ) : null}
      </div>

      <div className="relative flex min-w-0 flex-col gap-3 lg:flex-1">
        <h2 className="text-caption font-semibold uppercase tracking-wide text-scene-muted">Your next 7 days</h2>
        <ol className="grid list-none grid-cols-7 gap-1 p-0 md:gap-2">
          {days.map(({ date, today, marks }) => (
            <li
              key={date.toISOString()}
              data-today={today}
              aria-label={`${today ? 'Today' : longDate.format(date)}: ${
                marks.length === 0
                  ? 'nothing planned'
                  : [
                      marks.filter((m) => m === 'scheduled').length > 0 && plural(marks.filter((m) => m === 'scheduled').length, 'post scheduled', 'posts scheduled'),
                      marks.filter((m) => m === 'draft').length > 0 && plural(marks.filter((m) => m === 'draft').length, 'draft waiting', 'drafts waiting'),
                    ]
                      .filter(Boolean)
                      .join(', ')
              }`}
              className="db-day flex flex-col items-center gap-1 rounded-lg py-2 md:py-3"
            >
              <span aria-hidden="true" className={cn('text-caption font-semibold', today ? 'text-scene-ink' : 'text-scene-muted')}>
                {today ? 'Today' : shortDay.format(date)}
              </span>
              <span aria-hidden="true" className="font-display text-heading font-bold md:text-title">
                {date.getDate()}
              </span>
              <span aria-hidden="true" className="flex h-5 items-center justify-center gap-0.5">
                {marks.length === 0 ? <span className="db-no-mark h-0.5 w-2 rounded-sm" /> : null}
                {marks.map((mark, i) =>
                  mark === 'scheduled' ? (
                    <span key={i} className="flex size-4 items-center justify-center rounded-full bg-highlight text-highlight-on md:size-5">
                      <Check className="size-3" strokeWidth={3.2} />
                    </span>
                  ) : (
                    <span key={i} className="db-draft-mark size-4 rounded-full md:size-5" />
                  ),
                )}
              </span>
            </li>
          ))}
        </ol>
        <div aria-hidden="true" className="flex flex-wrap gap-4 text-caption font-medium text-scene-muted">
          <span className="flex items-center gap-2">
            <span className="size-3 rounded-full bg-highlight" />
            Scheduled
          </span>
          <span className="flex items-center gap-2">
            <span className="db-draft-mark size-3 rounded-full" />
            Draft waiting for you
          </span>
        </div>
      </div>
    </section>
  );
}
