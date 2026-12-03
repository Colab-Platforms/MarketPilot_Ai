'use client';

import { useState } from 'react';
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
import { useDashboard } from './use-dashboard';
import './dashboard.css';

const RANGES = [
  { value: '7d', label: '7 days' },
  { value: '30d', label: '30 days' },
  { value: '90d', label: '90 days' },
] as const;

const DAYS: Record<DashboardRange, number> = { '7d': 7, '30d': 30, '90d': 90 };
const shortDate = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

function periodNote(range: DashboardRange, now: Date): string {
  const days = DAYS[range];
  const start = new Date(now);
  start.setDate(start.getDate() - (days - 1));
  return `Last ${days} days · ${shortDate.format(start)} – ${shortDate.format(now)}, compared with the ${days} days before`;
}

export function HomeDashboard() {
  const [range, setRange] = useState<DashboardRange>('30d');
  // Approving here is local until the approval flow (M8) ships; the drafts are samples.
  const [approved, setApproved] = useState<ReadonlySet<string>>(new Set());
  const data = useDashboard(range);
  const firstName = useAuthStore((state) => state.context?.user.name.split(' ')[0]);
  const now = new Date();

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
              How you&apos;re doing
            </h2>
            <span className="text-body text-ink-tertiary">{periodNote(range, now)}</span>
          </span>
          <SegmentedControl options={RANGES} value={range} onChange={setRange} label="Time range" />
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
