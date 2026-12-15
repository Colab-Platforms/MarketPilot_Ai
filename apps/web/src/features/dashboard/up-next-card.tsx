import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { cn } from '@marketpilot/ui';
import { CardLink, DashboardCard } from './dashboard-card';
import { ChannelIcon } from './channel-mark';
import type { UpcomingPost } from './dashboard-types';
import { useFormatters } from './format';

const SHOWN = 3;

function isToday(date: Date, now: Date): boolean {
  return date.toDateString() === now.toDateString();
}

export function UpNextCard({ posts, connected, className }: { posts: UpcomingPost[]; connected: boolean | undefined; className?: string }) {
  const t = useTranslations('dashboard.upNext');
  const tSample = useTranslations('dashboard.sample');
  const tFormats = useTranslations('dashboard.formats');
  const format = useFormatters();
  const now = new Date();
  return (
    <DashboardCard
      title={t('title')}
      description={posts.length === 0 ? t('descriptionEmpty') : connected ? t('description') : t('descriptionNoChannel')}
      sample={false}
      action={<CardLink href="/calendar">{t('calendar')}</CardLink>}
      className={className}
    >
      {posts.length === 0 ? (
        <div className="flex flex-1 flex-col items-center justify-center gap-2 rounded-lg border border-dashed border-line-strong px-4 py-5 text-center">
          <span className="text-body font-semibold">{t('none')}</span>
          <span className="text-body text-ink-secondary">{connected === false ? t('noneHint') : t('noneHintConnected')}</span>
          <Link
            href={connected === false ? '/settings#channels' : '/calendar'}
            className="mt-1 inline-flex min-h-touch items-center rounded-lg border border-line-strong bg-surface px-4 text-body font-semibold hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {connected === false ? tSample('connect') : t('schedule')}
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
                  <span className="text-caption font-bold uppercase">{today ? t('today') : format.weekdayShort(post.scheduledFor)}</span>
                  <span className="font-display text-title font-bold">{post.scheduledFor.getDate()}</span>
                </span>
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <span className="truncate text-body font-semibold">{post.title}</span>
                  <span className="flex items-center gap-2 text-caption font-medium text-ink-tertiary">
                    <ChannelIcon channel={post.channel} className="size-3" />
                    {format.time(post.scheduledFor)} · {tFormats(post.format)}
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
