import { useTranslations } from 'next-intl';
import { TrendChart, type DataPoint } from '@marketpilot/ui';
import { CardLink, DashboardCard } from './dashboard-card';
import { useFormatters } from './format';

interface ReachCardProps {
  data: DataPoint[];
  sample: boolean;
  className?: string;
}

export function ReachCard({ data, sample, className }: ReachCardProps) {
  const t = useTranslations('dashboard.reach');
  const format = useFormatters();
  const peak = data.reduce<DataPoint | null>((best, d) => (best && best.value >= d.value ? best : d), null);
  const average = data.length > 0 ? Math.round(data.reduce((total, d) => total + d.value, 0) / data.length) : 0;

  return (
    <DashboardCard
      title={t('title')}
      description={t('description')}
      sample={sample}
      action={<CardLink href="/analytics">{t('report')}</CardLink>}
      className={className}
    >
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <div>
          <dt className="text-caption font-medium text-ink-tertiary">{t('dailyAverage')}</dt>
          <dd className="font-display text-title font-bold tabular-nums">{format.number(average)}</dd>
        </div>
        {peak ? (
          <div>
            <dt className="text-caption font-medium text-ink-tertiary">{t('bestDay')}</dt>
            <dd className="font-display text-title font-bold tabular-nums">
              {format.number(peak.value)}{' '}
              <span className="font-sans text-body font-medium text-ink-tertiary">{t('on', { label: peak.label })}</span>
            </dd>
          </div>
        ) : null}
      </dl>
      <TrendChart data={data} seriesLabel={t('title')} className="flex-1" />
    </DashboardCard>
  );
}
