import Link from 'next/link';
import { cn } from '@marketpilot/ui';
import { CardLink, DashboardCard } from './dashboard-card';
import { ChannelIcon } from './channel-mark';
import type { UpcomingPost } from './dashboard-types';

const SHOWN = 3;
const weekday = new Intl.DateTimeFormat('en-IN', { weekday: 'short' });
const time = new Intl.DateTimeFormat('en-IN', { hour: 'numeric', minute: '2-digit' });

function isToday(date: Date, now: Date): boolean {
  return date.toDateString() === now.toDateString();
}

export function UpNextCard({ posts, sample, className }: { posts: UpcomingPost[]; sample: boolean; className?: string }) {
  const now = new Date();
  return (
    <DashboardCard
      title="Up next"
      description={posts.length > 0 ? 'These go out on their own.' : 'Scheduled posts will show here.'}
      sample={sample}
      action={<CardLink href="/calendar">Calendar</CardLink>}
      className={className}
    >
      {posts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong px-4 py-5 text-center">
          <span className="text-body font-semibold">Nothing scheduled yet</span>
          <span className="text-body text-ink-secondary">Connect a channel and approved drafts show up here.</span>
          <Link
            href="/settings#channels"
            className="mt-1 inline-flex min-h-touch items-center rounded-lg border border-line-strong bg-surface px-4 text-body font-semibold hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            Connect a channel
          </Link>
        </div>
      ) : (
        <ol className="flex flex-1 list-none flex-col justify-between p-0">
          {posts.slice(0, SHOWN).map((post, i) => {
            const today = isToday(post.scheduledFor, now);
            return (
              <li key={post.id} className={cn('flex items-center gap-3 py-2', i > 0 && 'border-t border-line')}>
                <span
                  className={cn(
                    'flex w-12 shrink-0 flex-col items-center rounded-lg py-1',
                    i === 0 ? 'bg-accent-subtle text-accent' : 'bg-subtle text-ink-secondary',
                  )}
                >
                  <span className="text-caption font-bold uppercase">{today ? 'Today' : weekday.format(post.scheduledFor)}</span>
                  <span className="font-display text-title font-bold">{post.scheduledFor.getDate()}</span>
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-body font-semibold">{post.title}</span>
                  <span className="flex items-center gap-2 text-caption font-medium text-ink-tertiary">
                    <ChannelIcon channel={post.channel} className="size-3" />
                    {time.format(post.scheduledFor)} · {post.format}
                  </span>
                </span>
              </li>
            );
          })}
        </ol>
      )}
    </DashboardCard>
  );
}
