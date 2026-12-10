import Link from 'next/link';
import { Film, Image as ImageIcon, Images, Repeat2, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@marketpilot/ui';
import { CardLink, DashboardCard } from '@/features/dashboard/dashboard-card';
import { useFormatters } from '@/features/dashboard/format';
import { POSTS } from './sample-data';

const FORMAT_ICON: Record<(typeof POSTS)[number]['format'], LucideIcon> = { reel: Film, image: ImageIcon, carousel: Images };

export function BestPosts() {
  const t = useTranslations('analytics.posts');
  const format = useFormatters();
  return (
    <DashboardCard title={t('title')} description={t('description')} sample action={<CardLink href="/library">{t('all')}</CardLink>}>
      <ol className="flex list-none flex-col p-0">
        {POSTS.map((post, i) => {
          const Icon = FORMAT_ICON[post.format];
          return (
            <li key={post.id} className="flex flex-wrap items-center gap-3 border-t border-line py-3 md:gap-4">
              <span className="w-5 shrink-0 text-center font-display text-title font-bold text-ink-tertiary">
                <span className="sr-only">{t('rank', { rank: i + 1 })}</span>
                <span aria-hidden="true">{i + 1}</span>
              </span>
              <span aria-hidden="true" className={cn('size-12 shrink-0 rounded-md', post.tone)} />
              <span className="flex min-w-0 flex-1 flex-col gap-1">
                <span className="text-body font-semibold">{post.title}</span>
                <span className="flex items-center gap-2 text-caption text-ink-tertiary">
                  <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  {t(post.format)} · {post.date}
                </span>
              </span>
              <dl className="flex gap-4 text-caption">
                {(['reach', 'saves', 'taps'] as const).map((metric) => (
                  <div key={metric} className="flex flex-col">
                    <dt className="text-ink-tertiary">{t(metric === 'reach' ? 'reached' : metric)}</dt>
                    <dd className="font-semibold tabular-nums text-ink">{format.number(post[metric])}</dd>
                  </div>
                ))}
              </dl>
              <Link
                href="/create"
                aria-label={t('moreAria', { title: post.title })}
                className="inline-flex min-h-touch items-center gap-1 rounded-md px-3 text-label font-semibold text-accent hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <Repeat2 className="size-4" strokeWidth={1.5} aria-hidden="true" />
                {t('more')}
              </Link>
            </li>
          );
        })}
      </ol>
    </DashboardCard>
  );
}
