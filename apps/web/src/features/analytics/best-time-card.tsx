import Link from 'next/link';
import { CalendarClock } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@marketpilot/ui';
import { BEST_CELL, DAY_KEYS, ONLINE, SLOT_KEYS } from './sample-data';

const FACTS = [
  ['bestDay', 'bestDayValue'],
  ['peakHour', 'peakHourValue'],
  ['quietest', 'quietestValue'],
] as const;

export function BestTimeCard({ className }: { className?: string }) {
  const t = useTranslations('analytics.works');
  const td = useTranslations('analytics.days');
  const ts = useTranslations('analytics.slots');
  return (
    <article className={cn('flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-surface p-5 md:p-6', className)}>
      <div className="flex flex-col gap-1">
        <p className="flex items-center gap-2 text-caption font-semibold uppercase tracking-wide text-ink-tertiary">
          <CalendarClock className="size-4" strokeWidth={1.5} aria-hidden="true" />
          {t('bestTime')}
        </p>
        <h3 className="font-display text-title font-bold">{t('bestTimeHeadline')}</h3>
        <p className="text-label font-semibold text-success">{t('bestTimeFactor')}</p>
        <p className="text-body text-ink-secondary">{t('bestTimeText')}</p>
      </div>
      <div role="img" aria-label={t('legend')} className="grid grid-cols-8 items-center gap-1">
        <span />
        {DAY_KEYS.map((day) => (
          <span key={day} className="text-center text-caption text-ink-tertiary">
            {td(day)}
          </span>
        ))}
        {ONLINE.map((row, r) => (
          <div key={SLOT_KEYS[r]} className="contents">
            <span className="truncate pr-1 text-right text-caption text-ink-tertiary">{ts(SLOT_KEYS[r]!)}</span>
            {row.map((value, c) => {
              const best = r === BEST_CELL.row && c === BEST_CELL.column;
              return (
                <span key={c} className="flex aspect-square items-center justify-center">
                  <span
                    className={cn('rounded-full', best ? 'bg-accent' : 'bg-accent-line')}
                    style={{ width: `${Math.round(value * 100)}%`, height: `${Math.round(value * 100)}%` }}
                  />
                </span>
              );
            })}
          </div>
        ))}
      </div>
      <p className="text-caption text-ink-tertiary">{t('legend')}</p>
      <dl className="grid grid-cols-3 gap-3 border-t border-line pt-4">
        {FACTS.map(([label, value]) => (
          <div key={label} className="flex flex-col gap-1">
            <dt className="text-caption text-ink-tertiary">{t(label)}</dt>
            <dd className="text-label font-semibold">{t(value)}</dd>
          </div>
        ))}
      </dl>
      <Link href="/calendar" className="inline-flex min-h-touch w-fit items-center rounded-lg bg-accent px-4 text-label font-semibold text-accent-on hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2">
        {t('schedule')}
      </Link>
    </article>
  );
}
