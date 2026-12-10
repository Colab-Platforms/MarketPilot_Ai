import { useTranslations } from 'next-intl';
import { cn } from '@marketpilot/ui';
import { DashboardCard } from '@/features/dashboard/dashboard-card';
import { AGES, CITIES, WOMEN_PERCENT } from './sample-data';

function Bars({ rows }: { rows: { label: string; percent: number }[] }) {
  return (
    <ul className="flex list-none flex-col gap-2 p-0">
      {rows.map((row, i) => (
        <li key={row.label} className="flex flex-col gap-1">
          <span className="flex justify-between text-label">
            <span>{row.label}</span>
            <span className="tabular-nums text-ink-secondary">{row.percent}%</span>
          </span>
          <span className="h-2 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
            <span className={cn('block h-full rounded-full', i === 0 ? 'bg-accent' : 'bg-accent-line')} style={{ width: `${row.percent}%` }} />
          </span>
        </li>
      ))}
    </ul>
  );
}

export function Audience() {
  const t = useTranslations('analytics.audience');
  const otherPercent = 100 - CITIES.reduce((total, city) => total + city.percent, 0);
  return (
    <DashboardCard title={t('title')} description={t('description')} sample>
      <div className="grid grid-cols-1 gap-6 md:grid-cols-3">
        <div className="flex flex-col gap-3">
          <h3 className="text-label font-semibold text-ink-secondary">{t('cities')}</h3>
          <Bars rows={[...CITIES.map((c) => ({ label: c.name, percent: c.percent })), { label: t('other'), percent: otherPercent }]} />
        </div>
        <div className="flex flex-col gap-3">
          <h3 className="text-label font-semibold text-ink-secondary">{t('age')}</h3>
          <Bars rows={[...AGES]} />
        </div>
        <div className="flex flex-col gap-3">
          <h3 className="text-label font-semibold text-ink-secondary">{t('gender')}</h3>
          <p className="flex gap-4 text-body">
            <span>
              <b className="font-display text-title font-bold">{WOMEN_PERCENT}%</b> {t('women')}
            </span>
            <span>
              <b className="font-display text-title font-bold">{100 - WOMEN_PERCENT}%</b> {t('men')}
            </span>
          </p>
          <div role="img" aria-label={`${WOMEN_PERCENT}% ${t('women')}, ${100 - WOMEN_PERCENT}% ${t('men')}`} className="grid grid-cols-10 gap-1">
            {Array.from({ length: 100 }, (_, i) => (
              <span key={i} className={cn('aspect-square rounded-sm', i < WOMEN_PERCENT ? 'bg-accent' : 'bg-highlight')} />
            ))}
          </div>
          <p className="text-caption text-ink-tertiary">{t('square')}</p>
        </div>
      </div>
    </DashboardCard>
  );
}
