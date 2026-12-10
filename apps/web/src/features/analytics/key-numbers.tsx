import { ArrowDownRight, ArrowUpRight, Eye, Heart, MousePointerClick, UserPlus, type LucideIcon } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Sparkline, cn } from '@marketpilot/ui';
import { useFormatters } from '@/features/dashboard/format';
import type { KpiKey } from './sample-data';

export interface KpiValue {
  key: KpiKey;
  value: number;
  change: number;
  trend: number[];
  extra: { previous?: string; rate?: string; count?: string };
}

const ICONS: Record<KpiKey, LucideIcon> = { reach: Eye, interactions: Heart, followers: UserPlus, taps: MousePointerClick };

function usualOf(change: number): 'aboveUsual' | 'aboutUsual' | 'belowUsual' {
  if (change >= 0.1) return 'aboveUsual';
  return change >= 0 ? 'aboutUsual' : 'belowUsual';
}

export function KeyNumbers({ kpis }: { kpis: KpiValue[] }) {
  const t = useTranslations('analytics.kpi');
  const format = useFormatters();
  return (
    <section aria-label={t('label')} className="flex flex-col gap-3">
      <h2 className="text-heading">{t('label')}</h2>
      <ul className="grid list-none grid-cols-2 gap-3 p-0 md:gap-4 xl:grid-cols-4">
        {kpis.map((kpi) => {
          const Icon = ICONS[kpi.key];
          const up = kpi.change >= 0;
          const Arrow = up ? ArrowUpRight : ArrowDownRight;
          const percent = Math.round(Math.abs(kpi.change) * 100);
          const usual = usualOf(kpi.change);
          return (
            <li key={kpi.key} title={t(`${kpi.key}.tip`)} className="flex min-w-0 flex-col gap-2 rounded-xl border border-line bg-surface p-4 md:p-6">
              <span className="flex items-center gap-3">
                <span aria-hidden="true" className="hidden size-8 shrink-0 items-center justify-center rounded-md bg-subtle text-ink-secondary md:flex">
                  <Icon className="size-4" strokeWidth={2} />
                </span>
                <h3 className="text-body font-semibold text-ink-secondary">{t(`${kpi.key}.label`)}</h3>
              </span>
              <span className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                <span className="font-display text-metric font-bold tabular-nums md:text-display">
                  {kpi.key === 'followers' ? '+' : ''}
                  {format.number(kpi.value)}
                </span>
                <span
                  className={cn(
                    'inline-flex h-6 items-center gap-0.5 rounded-full px-2 text-caption font-semibold tabular-nums',
                    up ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger',
                  )}
                >
                  <Arrow className="size-3" strokeWidth={2.6} aria-hidden="true" />
                  <span className="sr-only">{t(up ? 'up' : 'down', { value: percent })}</span>
                  <span aria-hidden="true">{percent}%</span>
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-2 text-caption text-ink-tertiary">
                <span
                  className={cn(
                    'rounded-full px-2 py-0.5 font-semibold',
                    usual === 'aboveUsual' && 'bg-success-subtle text-success',
                    usual === 'aboutUsual' && 'bg-subtle text-ink-secondary',
                    usual === 'belowUsual' && 'bg-warning-subtle text-warning',
                  )}
                >
                  {t(usual)}
                </span>
                {t(`${kpi.key}.extra`, kpi.extra)}
              </span>
              <Sparkline values={kpi.trend} className="mt-auto" />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
