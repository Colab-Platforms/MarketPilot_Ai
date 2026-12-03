import { TrendChart, type DataPoint } from '@marketpilot/ui';
import { CardLink, DashboardCard } from './dashboard-card';
import { formatNumber } from './format';

interface ReachCardProps {
  data: DataPoint[];
  sample: boolean;
  className?: string;
}

export function ReachCard({ data, sample, className }: ReachCardProps) {
  const peak = data.reduce<DataPoint | null>((best, d) => (best && best.value >= d.value ? best : d), null);
  const average = data.length > 0 ? Math.round(data.reduce((total, d) => total + d.value, 0) / data.length) : 0;

  return (
    <DashboardCard
      title="People reached"
      description="Unique accounts that saw your posts each day"
      sample={sample}
      action={<CardLink href="/analytics">Full report</CardLink>}
      className={className}
    >
      <dl className="flex flex-wrap gap-x-8 gap-y-2">
        <div>
          <dt className="text-caption font-medium text-ink-tertiary">Daily average</dt>
          <dd className="font-display text-title font-bold tabular-nums">{formatNumber(average)}</dd>
        </div>
        {peak ? (
          <div>
            <dt className="text-caption font-medium text-ink-tertiary">Best day</dt>
            <dd className="font-display text-title font-bold tabular-nums">
              {formatNumber(peak.value)}{' '}
              <span className="font-sans text-body font-medium text-ink-tertiary">on {peak.label}</span>
            </dd>
          </div>
        ) : null}
      </dl>
      <TrendChart data={data} seriesLabel="People reached" className="flex-1" />
    </DashboardCard>
  );
}
