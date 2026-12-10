import { ChevronRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { DashboardCard } from '@/features/dashboard/dashboard-card';
import { useFormatters } from '@/features/dashboard/format';
import { FUNNEL } from './sample-data';

export function ContactFunnel() {
  const t = useTranslations('analytics.funnel');
  const format = useFormatters();
  const top = FUNNEL[0].value;
  return (
    <DashboardCard title={t('title')} description={t('description')} sample>
      <ol className="flex list-none flex-col gap-3 p-0">
        {FUNNEL.map((step, i) => {
          const previous = FUNNEL[i - 1];
          return (
            <li key={step.id} className="flex flex-col gap-1">
              {previous ? (
                <span className="flex items-center gap-1 pl-1 text-caption text-ink-tertiary">
                  <ChevronRight className="size-3 rotate-90" strokeWidth={2} aria-hidden="true" />
                  {t('carryOn', { percent: Math.round((step.value / previous.value) * 100) })}
                </span>
              ) : null}
              <span className="flex justify-between gap-3 text-label">
                <span>{t(step.id)}</span>
                <span className="font-semibold tabular-nums">{format.number(step.value)}</span>
              </span>
              <span className="h-3 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
                <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.max((step.value / top) * 100, 2)}%` }} />
              </span>
            </li>
          );
        })}
      </ol>
    </DashboardCard>
  );
}
