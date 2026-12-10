'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { PageHeader } from '@/components/page-header';
import { Audience } from './audience';
import { AnalyticsToolbar } from './analytics-toolbar';
import { BestPosts } from './best-posts';
import { ChannelCompare } from './channel-compare';
import { ContactFunnel } from './contact-funnel';
import { KeyNumbers, type KpiValue } from './key-numbers';
import { MarketPilotImpact } from './marketpilot-impact';
import { DATA_DAYS, KPI_CHANGE, SERIES, TAP_RATE, type ChannelFilter, type KpiKey, type Period } from './sample-data';
import { SummaryHero } from './summary-hero';
import { TrendSection } from './trend-section';
import { WhatWorks } from './what-works';

const sum = (values: number[]) => values.reduce((total, v) => total + v, 0);

export function AnalyticsPage() {
  const t = useTranslations('analytics');
  const [period, setPeriod] = useState<Period>(30);
  const [channel, setChannel] = useState<ChannelFilter>('all');
  // The sample covers 30 days, so the locked 90-day choice shows the same numbers with a note.
  const days = Math.min(period, DATA_DAYS);

  const reach = sum(SERIES.reach.slice(-days));
  const interactions = sum(SERIES.interactions.slice(-days));
  const followers = sum(SERIES.followers.slice(-days));
  const taps = Math.round(reach * TAP_RATE);
  const totals: Record<KpiKey, number> = { reach, interactions, followers, taps };
  const kpis: KpiValue[] = (['reach', 'interactions', 'followers', 'taps'] as const).map((key) => ({
    key,
    value: totals[key],
    change: KPI_CHANGE[key],
    trend: key === 'taps' ? SERIES.reach.slice(-days) : SERIES[key].slice(-days),
    extra: {
      previous: new Intl.NumberFormat('en-IN').format(Math.round(reach / (1 + KPI_CHANGE.reach))),
      rate: key === 'interactions' ? ((interactions / reach) * 100).toFixed(1) : ((taps / reach) * 100).toFixed(1),
      count: String(Math.round((followers / days) * 7)),
    },
  }));

  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-6">
      <PageHeader
        size="large"
        title={t('title')}
        description={t('description')}
        actions={<AnalyticsToolbar period={period} channel={channel} onPeriod={setPeriod} onChannel={setChannel} locked={period === 90} />}
      />
      <p className="-mt-3 flex items-center gap-2 text-caption text-ink-tertiary">
        <span aria-hidden="true" className="size-2 rounded-full bg-success" />
        {t('updated')}
      </p>
      <SummaryHero days={days} reach={reach} changePercent={Math.round(KPI_CHANGE.reach * 100)} channel={channel} />
      <KeyNumbers kpis={kpis} />
      <TrendSection days={days} />
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <BestPosts />
        </div>
        <ChannelCompare />
      </div>
      <MarketPilotImpact days={days} />
      <WhatWorks />
      <ContactFunnel />
      <Audience />
      <p className="text-caption text-ink-tertiary">{t('note')}</p>
    </div>
  );
}
