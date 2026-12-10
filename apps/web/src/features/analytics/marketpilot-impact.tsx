import Link from 'next/link';
import { Clock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { DashboardCard } from '@/features/dashboard/dashboard-card';
import { IMPACT } from './sample-data';

export function MarketPilotImpact({ days }: { days: number }) {
  const t = useTranslations('analytics.impact');
  return (
    <DashboardCard title={t('title')} sample>
      <p className="flex items-start gap-2 text-body text-ink-secondary">
        <Clock className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        {t('saved', { hours: IMPACT.hoursSaved, days })}
      </p>
      <dl className="grid grid-cols-3 gap-3">
        {(['made', 'posted', 'missed'] as const).map((key) => (
          <div key={key} className="flex flex-col gap-1 rounded-lg bg-subtle p-3">
            <dt className="text-caption text-ink-secondary">{t(key)}</dt>
            <dd className="font-display text-metric font-bold tabular-nums">{IMPACT[key]}</dd>
          </div>
        ))}
      </dl>
      <div className="flex flex-col gap-1 border-t border-line pt-4">
        <Link href="/home" className="text-body font-semibold text-accent underline underline-offset-2">
          {t('waiting', { count: IMPACT.drafts })}
        </Link>
        <p className="text-body text-ink-secondary">{t('line')}</p>
      </div>
      <Link
        href="/home"
        className="inline-flex min-h-touch w-fit items-center rounded-lg border border-line-strong px-4 text-label font-semibold hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {t('button')}
      </Link>
    </DashboardCard>
  );
}
