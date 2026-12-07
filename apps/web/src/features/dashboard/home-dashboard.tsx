'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { SegmentedControl } from '@marketpilot/ui';
import { CreditsStrip } from '@/features/billing/credits-card';
import { useAuthStore } from '@/lib/auth-store';
import { ApprovalsCard } from './approvals-card';
import { BestDaysCard } from './best-days-card';
import { BrandProfileCard } from './brand-profile-card';
import { ChannelsCard } from './channels-card';
import type { DashboardRange } from './dashboard-types';
import { HomeHero } from './home-hero';
import { KpiTiles } from './kpi-tiles';
import { ReachCard } from './reach-card';
import { SampleNotice } from './sample-notice';
import { TopPostsCard } from './top-posts-card';
import { UpNextCard } from './up-next-card';
import { useFormatters } from './format';
import { useDashboard } from './use-dashboard';
import './dashboard.css';

const RANGE_VALUES = ['7d', '30d', '90d'] as const;
const DAYS: Record<DashboardRange, number> = { '7d': 7, '30d': 30, '90d': 90 };

export function HomeDashboard() {
  const t = useTranslations('dashboard');
  const format = useFormatters();
  const [range, setRange] = useState<DashboardRange>('30d');
  // Approving here is local until the approval flow (M8) ships; the drafts are samples.
  const [approved, setApproved] = useState<ReadonlySet<string>>(new Set());
  const data = useDashboard(range);
  const firstName = useAuthStore((state) => state.context?.user.name.split(' ')[0]);
  const now = new Date();
  const ranges = RANGE_VALUES.map((value) => ({ value, label: t(`ranges.${value}`) }));
  const periodStart = new Date(now);
  periodStart.setDate(periodStart.getDate() - (DAYS[range] - 1));

  function onApprove(id: string, yes: boolean) {
    setApproved((current) => {
      const next = new Set(current);
      if (yes) next.add(id);
      else next.delete(id);
      return next;
    });
  }

  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-4 md:gap-6">
      <HomeHero firstName={firstName} now={now} approvals={data.approvals} approved={approved} upNext={data.upNext} />
      <CreditsStrip className="md:hidden" />

      <div className="grid grid-flow-row-dense grid-cols-12 gap-4">
        <ApprovalsCard
          approvals={data.approvals}
          approved={approved}
          onApprove={onApprove}
          sample={data.isSample}
          className="col-span-12 xl:col-span-7 xl:row-span-2"
        />
        <UpNextCard posts={data.upNext} sample={data.isSample} className="col-span-12 md:col-span-6 xl:col-span-5" />
        <BrandProfileCard className="col-span-12 md:col-span-6 xl:col-span-5" />

        <div className="col-span-12 mt-4 flex flex-col gap-3 md:flex-row md:items-end">
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <h2 id="perf-title" className="font-display text-title font-bold">
              {t('performance.title')}
            </h2>
            <span className="text-body text-ink-tertiary">{t('performance.period', { days: DAYS[range], start: format.shortDate(periodStart), end: format.shortDate(now) })}</span>
          </span>
          <SegmentedControl options={ranges} value={range} onChange={setRange} label={t('ranges.label')} />
        </div>

        {data.isSample ? <SampleNotice /> : null}
        <KpiTiles kpis={data.kpis} />
        <ReachCard data={data.reach} sample={data.isSample} className="col-span-12 xl:col-span-8" />
        <BestDaysCard data={data.bestDays} sample={data.isSample} className="col-span-12 md:col-span-6 xl:col-span-4" />
        <TopPostsCard posts={data.topPosts} sample={data.isSample} className="col-span-12 xl:col-span-7" />
        <ChannelsCard channels={data.channels} sample={data.isSample} className="col-span-12 md:col-span-6 xl:col-span-5" />
      </div>
    </div>
  );
}
