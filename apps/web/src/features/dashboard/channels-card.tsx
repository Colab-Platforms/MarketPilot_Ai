import { useTranslations } from 'next-intl';
import { cn } from '@marketpilot/ui';
import { CardLink, DashboardCard } from './dashboard-card';
import { ChannelMark, channelLabel } from './channel-mark';
import type { Channel, ChannelShare } from './dashboard-types';
import { useFormatters } from './format';

const SWATCH: Record<Channel, string> = {
  instagram: 'bg-accent',
  facebook: 'bg-warning',
  whatsapp: 'bg-info',
};

export function ChannelsCard({ channels, sample, className }: { channels: ChannelShare[]; sample: boolean; className?: string }) {
  const t = useTranslations('dashboard.channels');
  const format = useFormatters();
  const total = channels.reduce((sum, c) => sum + c.reach, 0);
  const share = (c: ChannelShare) => (total > 0 ? c.reach / total : 0);

  return (
    <DashboardCard
      title={t('title')}
      description={t('description')}
      sample={sample}
      action={<CardLink href="/settings#channels">{t('manage')}</CardLink>}
      className={className}
    >
      <div aria-hidden="true" className="flex h-3 gap-1">
        {channels.map((c) => (
          <span key={c.channel} className={cn('rounded-full', SWATCH[c.channel])} style={{ width: `${share(c) * 100}%` }} />
        ))}
      </div>
      <ul className="flex list-none flex-col gap-4 p-0">
        {channels.map((c) => (
          <li key={c.channel} className="flex items-center gap-3">
            <ChannelMark channel={c.channel} className="rounded-md" />
            <span className="flex flex-1 flex-col">
              <span className="flex items-center gap-2 text-body font-semibold">
                <span aria-hidden="true" className={cn('size-3 rounded-sm', SWATCH[c.channel])} />
                {channelLabel(c.channel)}
              </span>
              <span className="text-caption font-medium text-ink-tertiary">{t('posts', { count: format.number(c.posts) })}</span>
            </span>
            <span className="flex flex-col items-end">
              <span className="text-heading font-bold tabular-nums">{format.percent(share(c))}</span>
              <span className="text-caption tabular-nums text-ink-tertiary">{t('people', { count: format.number(c.reach) })}</span>
            </span>
          </li>
        ))}
      </ul>
    </DashboardCard>
  );
}
