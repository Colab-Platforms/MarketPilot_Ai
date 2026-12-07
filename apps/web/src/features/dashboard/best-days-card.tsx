import { useTranslations } from 'next-intl';
import type { DataPoint } from '@marketpilot/ui';
import { cn } from '@marketpilot/ui';
import { SampleBadge } from './dashboard-card';

// The spotlight tile: which weekday gets the most interactions per post.
type Weekday = 'Mon' | 'Tue' | 'Wed' | 'Thu' | 'Fri' | 'Sat' | 'Sun';

export function BestDaysCard({ data, sample, className }: { data: DataPoint[]; sample: boolean; className?: string }) {
  const t = useTranslations('dashboard.bestDays');
  if (data.length === 0) return null;
  const best = data.reduce((top, d, i) => (d.value > (data[top]?.value ?? -1) ? i : top), 0);
  const top = data[best];
  const peak = top?.value ?? 1;
  const others = data.filter((_, i) => i !== best);
  const othersAverage = others.reduce((sum, d) => sum + d.value, 0) / Math.max(others.length, 1);
  const lift = othersAverage > 0 ? Math.round(((peak - othersAverage) / othersAverage) * 100) : 0;
  const dayName = top ? t(`days.${top.label as Weekday}`) : '';

  return (
    <section aria-labelledby="best-day-title" className={cn('flex min-w-0 flex-col gap-1 rounded-xl bg-spot p-5 text-spot-ink md:p-6', className)}>
      <h3 id="best-day-title" className="flex items-center gap-2 text-body font-semibold text-spot-muted">
        {t('title')}
        {sample ? <SampleBadge onDark /> : null}
      </h3>
      <span className="font-display text-stat font-bold">{dayName}</span>
      <span className="text-body text-spot-muted md:text-lead">
        {t('text', { peak, lift })}
      </span>
      <div
        role="img"
        aria-label={t('chartAria', { day: dayName, peak })}
        className="mt-auto grid h-chart-sm grid-cols-7 items-end gap-2 pt-4"
      >
        {data.map((d, i) => (
          <span key={d.label} className="flex h-full flex-col items-center justify-end gap-2">
            <span
              className={cn('w-full rounded-md', i === best ? 'bg-spot-best' : 'bg-spot-bar')}
              style={{ height: `${Math.round((d.value / peak) * 100)}%` }}
            />
            <span className={cn('text-caption', i === best ? 'font-bold text-spot-ink' : 'font-medium text-spot-muted')}>
              {t(`initials.${d.label as Weekday}`)}
            </span>
          </span>
        ))}
      </div>
    </section>
  );
}
