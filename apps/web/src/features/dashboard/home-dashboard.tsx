'use client';

import { useState } from 'react';
import type { Post } from '@marketpilot/contracts';
import { useQueryClient } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { SegmentedControl } from '@marketpilot/ui';
import { CreditsStrip } from '@/features/billing/credits-card';
import { usePostCommand, type PostCommand } from '@/features/calendar/calendar-api';
import { ComposerDialog } from '@/features/calendar/composer-dialog';
import { usePostText } from '@/features/calendar/post-text';
import { APPROVE_ROLES, EDIT_ROLES } from '@/features/calendar/roles';
import { PlanWeekCard } from '@/features/planner/plan-week-card';
import { plannerKey } from '@/features/planner/planner-api';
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
import { useHomePosts } from './use-home-posts';
import './dashboard.css';

const RANGE_VALUES = ['7d', '30d', '90d'] as const;
const DAYS: Record<DashboardRange, number> = { '7d': 7, '30d': 30, '90d': 90 };

export function HomeDashboard() {
  const t = useTranslations('dashboard');
  const format = useFormatters();
  const [range, setRange] = useState<DashboardRange>('30d');
  const data = useDashboard(range);
  const firstName = useAuthStore((state) => state.context?.user.name.split(' ')[0]);
  const now = new Date();
  const ranges = RANGE_VALUES.map((value) => ({ value, label: t(`ranges.${value}`) }));
  const periodStart = new Date(now);
  periodStart.setDate(periodStart.getDate() - (DAYS[range] - 1));

  const text = usePostText();
  const home = useHomePosts(text.name);
  const role = useAuthStore((state) => state.context?.role) ?? '';
  const [editing, setEditing] = useState<Post | null>(null);
  const command = usePostCommand();
  const queryClient = useQueryClient();
  const busy = command.isPending ? command.variables : null;

  // The planner counts waiting drafts, so it is read again after each answer.
  const answer = (next: PostCommand) =>
    command.mutate(next, { onSettled: () => queryClient.invalidateQueries({ queryKey: plannerKey }) });

  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-4 md:gap-6">
      <HomeHero
        firstName={firstName}
        now={now}
        drafts={home.drafts.map((draft) => draft.at)}
        scheduled={home.upNext.map((post) => post.scheduledFor)}
        publishing={home.connected ?? false}
      />
      <CreditsStrip className="md:hidden" />

      <PlanWeekCard />

      <div className="grid grid-flow-row-dense grid-cols-12 gap-4">
        <ApprovalsCard
          drafts={home.drafts}
          isPending={home.isPending}
          isError={home.isError}
          canEdit={EDIT_ROLES.has(role)}
          canApprove={APPROVE_ROLES.has(role)}
          busyId={busy && 'post' in busy ? busy.post.id : null}
          error={command.isError ? command.error.message : null}
          onApprove={(post) => answer({ type: 'approve', post })}
          onReject={(post) => answer({ type: 'reject', post, note: '' })}
          onEdit={setEditing}
          className="col-span-12 xl:col-span-7 xl:row-span-2"
        />
        <UpNextCard posts={home.upNext} connected={home.connected} className="col-span-12 md:col-span-6 xl:col-span-5" />
        <BrandProfileCard className="col-span-12 md:col-span-6 xl:col-span-5" />

        <div className="relative col-span-12">
          <div aria-hidden inert className="pointer-events-none grid select-none grid-cols-12 gap-4 blur-md">
            <div className="col-span-12 mt-4 flex flex-col gap-3 md:flex-row md:items-end">
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <h2 id="perf-title" className="font-display text-title font-bold">
                  {t('performance.title')}
                </h2>
                <span className="text-body text-ink-tertiary">{t('performance.period', { days: DAYS[range], start: format.shortDate(periodStart), end: format.shortDate(now) })}</span>
              </span>
              <SegmentedControl options={ranges} value={range} onChange={setRange} label={t('ranges.label')} />
            </div>

            {data.isSample ? <SampleNotice connected={home.connected} /> : null}
            <KpiTiles kpis={data.kpis} />
            <ReachCard data={data.reach} sample={data.isSample} className="col-span-12 xl:col-span-8" />
            <BestDaysCard data={data.bestDays} sample={data.isSample} className="col-span-12 md:col-span-6 xl:col-span-4" />
            <TopPostsCard posts={data.topPosts} sample={data.isSample} className="col-span-12 xl:col-span-7" />
            <ChannelsCard channels={data.channels} sample={data.isSample} className="col-span-12 md:col-span-6 xl:col-span-5" />
          </div>
          <div className="absolute inset-0 flex items-start justify-center pt-20">
            <div role="status" className="rounded-lg bg-surface px-6 py-4 text-center shadow-lg">
              <p className="text-lg font-semibold">{t('performance.comingSoonTitle')}</p>
              <p className="text-sm text-ink-secondary">{t('performance.comingSoonBody')}</p>
            </div>
          </div>
        </div>
      </div>

      {editing ? <ComposerDialog seed={{ post: editing }} today={home.today} onClose={() => setEditing(null)} /> : null}
    </div>
  );
}
