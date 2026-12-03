import type { DataPoint } from '@marketpilot/ui';
import { cn } from '@marketpilot/ui';
import { SampleBadge } from './dashboard-card';

const FULL_DAY: Record<string, string> = {
  Mon: 'Monday',
  Tue: 'Tuesday',
  Wed: 'Wednesday',
  Thu: 'Thursday',
  Fri: 'Friday',
  Sat: 'Saturday',
  Sun: 'Sunday',
};

// The spotlight tile: which weekday gets the most interactions per post.
export function BestDaysCard({ data, sample, className }: { data: DataPoint[]; sample: boolean; className?: string }) {
  if (data.length === 0) return null;
  const best = data.reduce((top, d, i) => (d.value > (data[top]?.value ?? -1) ? i : top), 0);
  const top = data[best];
  const peak = top?.value ?? 1;
  const others = data.filter((_, i) => i !== best);
  const othersAverage = others.reduce((sum, d) => sum + d.value, 0) / Math.max(others.length, 1);
  const lift = othersAverage > 0 ? Math.round(((peak - othersAverage) / othersAverage) * 100) : 0;
  const dayName = FULL_DAY[top?.label ?? ''] ?? top?.label ?? '';

  return (
    <section aria-labelledby="best-day-title" className={cn('flex min-w-0 flex-col gap-1 rounded-xl bg-spot p-5 text-spot-ink md:p-6', className)}>
      <h3 id="best-day-title" className="flex items-center gap-2 text-body font-semibold text-spot-muted">
        Best time to post
        {sample ? <SampleBadge onDark /> : null}
      </h3>
      <span className="font-display text-stat font-bold">{dayName}</span>
      <span className="text-body text-spot-muted md:text-lead">
        Posts get {peak} interactions on average, {lift}% more than other days.
      </span>
      <div
        role="img"
        aria-label={`Interactions per post by weekday, highest on ${dayName} at ${peak}`}
        className="mt-auto grid h-chart-sm grid-cols-7 items-end gap-2 pt-4"
      >
        {data.map((d, i) => (
          <span key={d.label} className="flex h-full flex-col items-center justify-end gap-2">
            <span
              className={cn('w-full rounded-md', i === best ? 'bg-spot-best' : 'bg-spot-bar')}
              style={{ height: `${Math.round((d.value / peak) * 100)}%` }}
            />
            <span className={cn('text-caption', i === best ? 'font-bold text-spot-ink' : 'font-medium text-spot-muted')}>
              {d.label.slice(0, 1)}
            </span>
          </span>
        ))}
      </div>
    </section>
  );
}
