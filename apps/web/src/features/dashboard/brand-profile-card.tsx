'use client';

import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Alert, Skeleton, cn } from '@marketpilot/ui';
import { useProfile } from '@/features/profile/profile-api';
import { SECTION_GROUPS, sectionsOf, tally } from '@/features/profile/section-groups';

export function BrandProfileCard({ className }: { className?: string }) {
  const t = useTranslations('dashboard.brandProfile');
  const query = useProfile();
  const shell = cn('flex min-w-0 flex-col gap-4 rounded-xl bg-accent-subtle p-5 md:p-6', className);

  if (query.isPending) {
    return (
      <div className={shell} aria-busy="true">
        <Skeleton className="h-12 w-1/2" />
        <Skeleton className="h-3 w-full" />
        <Skeleton className="h-24 w-full" />
      </div>
    );
  }
  if (query.isError || !query.data) {
    return (
      <div className={shell}>
        <Alert tone="danger">{t('error')}</Alert>
      </div>
    );
  }

  const live = query.data.sections.filter((s) => !s.skipped);
  const { filled, total } = query.data.completeness;
  const percent = total > 0 ? Math.round((filled / total) * 100) : 0;
  const groups = SECTION_GROUPS.map((group) => ({ ...group, ...tally(sectionsOf(group, live)) })).filter(
    (g) => g.total > 0,
  );
  const next = live
    .filter((s) => s.total > 0 && s.filled < s.total)
    .sort((a, b) => a.filled / a.total - b.filled / b.total)[0];

  return (
    <section aria-labelledby="bp-title" className={shell}>
      <div className="flex flex-wrap items-end gap-3">
        <span className="flex flex-1 flex-col gap-0.5">
          <h3 id="bp-title" className="text-body font-semibold text-ink-secondary">
            {t('title')}
          </h3>
          <span className="flex items-baseline gap-2">
            <span className="font-display text-stat font-bold tabular-nums">{percent}%</span>
            <span className="text-heading">{t('complete')}</span>
          </span>
        </span>
        <span className="text-body tabular-nums text-ink-secondary">
          {t('details', { filled, total })}
        </span>
      </div>

      <div
        role="img"
        aria-label={t('chartAria', { percent, groups: groups.map((g) => `${g.name} ${t('count', { filled: g.filled, total: g.total })}`).join(', ') })}
        className="flex gap-1"
      >
        {groups.map((g) => (
          <span key={g.name} className="h-2 overflow-hidden rounded-full bg-surface" style={{ flex: `${g.total} 1 0` }}>
            <span className={cn('block h-2 rounded-full', g.bar)} style={{ width: `${Math.round((g.filled / g.total) * 100)}%` }} />
          </span>
        ))}
      </div>

      <ul aria-hidden="true" className="-mt-1 flex list-none flex-col gap-1 p-0 text-body">
        {groups.map((g) => (
          <li key={g.name} className="flex items-center gap-3">
            <span className={cn('size-3 shrink-0 rounded-sm', g.bar)} />
            <span className="flex-1 font-medium">{g.name}</span>
            <span className={cn('font-semibold tabular-nums', g.filled / g.total < 0.2 ? 'text-highlight-text' : 'text-ink-tertiary')}>
              {t('count', { filled: g.filled, total: g.total })}
            </span>
          </li>
        ))}
      </ul>

      {next ? (
        <Link
          href={`/brand#${next.id}`}
          className="flex flex-1 items-center gap-3 rounded-lg bg-surface px-4 py-3 transition-colors duration-fast hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="text-caption font-semibold text-accent">{t('nextStep')}</span>
            <span className="text-heading">{next.title}</span>
            <span className="text-body text-ink-secondary">{next.description}</span>
          </span>
          <span aria-hidden="true" className="flex h-control w-control shrink-0 items-center justify-center rounded-full bg-accent-subtle text-accent">
            <ArrowRight className="size-4" strokeWidth={2} />
          </span>
        </Link>
      ) : null}

      <Link
        href="/brand"
        className="flex min-h-touch items-center justify-center gap-2 rounded-lg bg-accent text-body font-semibold text-accent-on transition-colors duration-fast hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
      >
        {next ? t('completeCta') : t('reviewCta')}
        <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
      </Link>
    </section>
  );
}
