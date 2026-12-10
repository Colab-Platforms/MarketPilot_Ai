'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { SegmentedControl, TrendChart, type DataPoint } from '@marketpilot/ui';
import { DashboardCard } from '@/features/dashboard/dashboard-card';
import { useFormatters } from '@/features/dashboard/format';
import { SERIES, type MetricKey } from './sample-data';

const METRICS: MetricKey[] = ['reach', 'interactions', 'followers'];

export function TrendSection({ days }: { days: number }) {
  const t = useTranslations('analytics.trend');
  const format = useFormatters();
  const [metric, setMetric] = useState<MetricKey>('reach');
  const today = new Date();
  const values = SERIES[metric].slice(-days);
  const data: DataPoint[] = values.map((value, i) => {
    const day = new Date(today);
    day.setDate(today.getDate() - (values.length - 1 - i));
    return { label: format.shortDate(day), value };
  });
  const best = data.reduce((top, point) => (point.value > top.value ? point : top), data[0]!);
  const name = t(metric);
  return (
    <DashboardCard
      title={t('title', { metric: name })}
      description={t('current', { days })}
      sample
      action={
        <SegmentedControl
          label={t('metric')}
          options={METRICS.map((value) => ({ value, label: t(value) }))}
          value={metric}
          onChange={setMetric}
        />
      }
    >
      <TrendChart data={data} seriesLabel={name} formatValue={format.number} />
      <p className="text-body text-ink-secondary">
        <b className="font-semibold text-ink">{t('best', { day: best.label })}</b> · {format.number(best.value)}
      </p>
    </DashboardCard>
  );
}
