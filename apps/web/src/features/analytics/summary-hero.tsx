import Link from 'next/link';
import { ArrowRight, ThumbsUp, TrendingUp } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useFormatters } from '@/features/dashboard/format';
import type { ChannelFilter } from './sample-data';

interface HeroProps {
  days: number;
  reach: number;
  changePercent: number;
  channel: ChannelFilter;
}

export function SummaryHero({ days, reach, changePercent, channel }: HeroProps) {
  const t = useTranslations('analytics');
  const format = useFormatters();
  const head =
    channel === 'all'
      ? t('hero.headAll', { reach: format.number(reach), change: changePercent, days })
      : t('hero.headChannel', { channel: t(`channel.${channel}`), reach: format.number(reach), change: changePercent, days });
  return (
    <section aria-labelledby="analytics-hero" className="flex flex-col gap-4 rounded-xl bg-spot p-5 text-spot-ink md:p-8">
      <p className="text-label font-semibold uppercase tracking-wide">{t('hero.kicker', { days })}</p>
      <h2 id="analytics-hero" className="max-w-prose font-display text-title font-bold md:text-display">
        {head}
      </h2>
      <div className="flex flex-col gap-2 text-body">
        <p className="flex items-start gap-2">
          <ThumbsUp className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>
            <b className="font-semibold">{t('hero.win')}</b> {t('hero.winText')}
          </span>
        </p>
        <p className="flex items-start gap-2">
          <TrendingUp className="mt-0.5 size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          <span>
            <b className="font-semibold">{t('hero.watch')}</b> {t('hero.watchText')}
          </span>
        </p>
      </div>
      <Link
        href="/create/reels"
        className="inline-flex min-h-touch w-fit items-center gap-2 rounded-lg bg-surface px-4 text-label font-semibold text-ink hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-surface"
      >
        {t('hero.cta')}
        <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </Link>
    </section>
  );
}
