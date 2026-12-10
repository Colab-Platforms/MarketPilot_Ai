'use client';

import Link from 'next/link';
import { Facebook, Instagram, Lock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SegmentedControl } from '@marketpilot/ui';
import type { ChannelFilter, Period } from './sample-data';

interface ToolbarProps {
  period: Period;
  channel: ChannelFilter;
  onPeriod: (period: Period) => void;
  onChannel: (channel: ChannelFilter) => void;
  locked: boolean;
}

export function AnalyticsToolbar({ period, channel, onPeriod, onChannel, locked }: ToolbarProps) {
  const t = useTranslations('analytics');
  const periods = ([7, 30, 90] as const).map((value) => ({
    value: String(value),
    label: t(`period.d${value}`),
    icon: value === 90 ? <Lock className="size-4" strokeWidth={1.5} aria-hidden="true" /> : undefined,
  }));
  const channels = [
    { value: 'all' as const, label: t('channel.all') },
    { value: 'instagram' as const, label: t('channel.instagram'), icon: <Instagram className="size-4" strokeWidth={1.5} aria-hidden="true" /> },
    { value: 'facebook' as const, label: t('channel.facebook'), icon: <Facebook className="size-4" strokeWidth={1.5} aria-hidden="true" /> },
  ];
  return (
    <div className="flex flex-col items-start gap-3 md:items-end">
      <div className="flex flex-wrap gap-3 md:justify-end">
        <SegmentedControl label={t('period.label')} options={periods} value={String(period)} onChange={(value) => onPeriod(Number(value) as Period)} className="h-12" />
        <SegmentedControl label={t('channel.label')} options={channels} value={channel} onChange={onChannel} className="h-12" />
      </div>
      {locked ? (
        <p role="status" className="flex flex-wrap items-center gap-2 rounded-md bg-highlight-subtle px-3 py-2 text-label text-highlight-text">
          {t('period.locked')}
          <Link href="/settings#plan" className="font-semibold underline underline-offset-2">
            {t('period.plans')}
          </Link>
        </p>
      ) : null}
    </div>
  );
}
