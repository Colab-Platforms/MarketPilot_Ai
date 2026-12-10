import { useTranslations } from 'next-intl';
import { DashboardCard } from '@/features/dashboard/dashboard-card';
import { useFormatters } from '@/features/dashboard/format';
import { CHANNEL_SPLIT } from './sample-data';

export function ChannelCompare() {
  const t = useTranslations('analytics.compare');
  const tc = useTranslations('analytics.channel');
  const format = useFormatters();
  return (
    <DashboardCard title={t('title')} description={t('description')} sample>
      <div className="flex gap-4 text-caption font-semibold" aria-hidden="true">
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-accent" />
          {tc('instagram')}
        </span>
        <span className="flex items-center gap-2">
          <span className="size-3 rounded-full bg-highlight" />
          {tc('facebook')}
        </span>
      </div>
      <dl className="flex flex-col gap-4">
        {CHANNEL_SPLIT.map((row) => {
          const total = row.instagram + row.facebook;
          const instagram = Math.round((row.instagram / total) * 100);
          return (
            <div key={row.id} className="flex flex-col gap-1">
              <dt className="text-label text-ink-secondary">{t(row.id)}</dt>
              <dd className="flex flex-col gap-1">
                <span
                  role="img"
                  aria-label={`${tc('instagram')} ${format.number(row.instagram)}, ${tc('facebook')} ${format.number(row.facebook)}`}
                  className="flex h-3 overflow-hidden rounded-full bg-highlight"
                >
                  <span className="bg-accent" style={{ width: `${instagram}%` }} />
                </span>
                <span className="flex justify-between text-caption tabular-nums text-ink-secondary" aria-hidden="true">
                  <span>{format.number(row.instagram)}</span>
                  <span>{format.number(row.facebook)}</span>
                </span>
              </dd>
            </div>
          );
        })}
      </dl>
      <p className="text-body text-ink-secondary">{t.rich('insight', { b: (chunks) => <b className="font-semibold text-ink">{chunks}</b> })}</p>
    </DashboardCard>
  );
}
