import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { BarChart, cn } from '@marketpilot/ui';
import { SampleBadge } from '@/features/dashboard/dashboard-card';
import { useFormatters } from '@/features/dashboard/format';
import { BestTimeCard } from './best-time-card';
import { LANGUAGES, TOPICS, TYPE_REACH } from './sample-data';

const CARD = 'flex min-w-0 flex-col gap-4 rounded-xl border border-line bg-surface p-5 md:p-6';

function Kicker({ children }: { children: string }) {
  return <p className="text-caption font-semibold uppercase tracking-wide text-ink-tertiary">{children}</p>;
}

function ActionLink({ href, children }: { href: string; children: string }) {
  return (
    <Link href={href} className="mt-auto inline-flex min-h-touch w-fit items-center gap-1 text-label font-semibold text-accent hover:text-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
      {children}
      <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
    </Link>
  );
}

function Share({ label, percent, strong }: { label: string; percent: number; strong?: boolean }) {
  return (
    <li className="flex flex-col gap-1">
      <span className="flex justify-between text-label">
        <span>{label}</span>
        <span className="tabular-nums text-ink-secondary">{percent}%</span>
      </span>
      <span className="h-2 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
        <span className={cn('block h-full rounded-full', strong ? 'bg-accent' : 'bg-accent-line')} style={{ width: `${percent}%` }} />
      </span>
    </li>
  );
}

export function WhatWorks() {
  const t = useTranslations('analytics.works');
  const tt = useTranslations('analytics.types');
  const tp = useTranslations('analytics.topics');
  const tl = useTranslations('analytics.languages');
  const format = useFormatters();
  const mostComments = Math.max(...LANGUAGES.map((l) => l.comments));
  return (
    <section aria-labelledby="works-title" className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <h2 id="works-title" className="flex flex-wrap items-center gap-2 text-heading">
          {t('title')}
          <SampleBadge />
        </h2>
        <p className="text-body text-ink-tertiary">{t('description')}</p>
      </div>
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        <BestTimeCard className="lg:row-span-2" />

        <article className={CARD}>
          <Kicker>{t('bestType')}</Kicker>
          <h3 className="font-display text-title font-bold">{t('bestTypeHeadline')}</h3>
          <BarChart
            data={TYPE_REACH.map((row) => ({ label: tt(row.id), value: row.value }))}
            seriesLabel={t('bestTypeNote')}
            highlightIndex={0}
            formatValue={format.number}
          />
          <p className="text-caption text-ink-tertiary">{t('bestTypeNote')}</p>
          <ActionLink href="/create/reels">{t('makeReel')}</ActionLink>
        </article>

        <article className={CARD}>
          <Kicker>{t('bestTopic')}</Kicker>
          <h3 className="font-display text-title font-bold">{t('bestTopicHeadline')}</h3>
          <p className="text-body text-ink-secondary">{t('bestTopicText')}</p>
          <ul className="flex list-none flex-col gap-3 p-0">
            {TOPICS.map((topic, i) => (
              <Share key={topic.id} label={tp(topic.id)} percent={topic.percent} strong={i === 0} />
            ))}
          </ul>
          <ActionLink href="/home">{t('tipsIdeas')}</ActionLink>
        </article>

        <article className={CARD}>
          <Kicker>{t('bestLanguage')}</Kicker>
          <h3 className="font-display text-title font-bold">{t('bestLanguageHeadline')}</h3>
          <p className="text-body text-ink-secondary">{t.rich('bestLanguageText', { b: (chunks) => <b className="font-semibold text-ink">{chunks}</b> })}</p>
          <ul className="flex list-none flex-col gap-3 p-0" aria-label={t('commentsPerPost')}>
            {LANGUAGES.map((language, i) => (
              <li key={language.id} className="flex flex-col gap-1">
                <span className="flex justify-between gap-3 text-label">
                  <span>
                    {tl(language.id)} <span className="text-ink-tertiary">{tl(`${language.id}Example`)}</span>
                  </span>
                  <span className="tabular-nums text-ink-secondary">{language.comments}</span>
                </span>
                <span className="h-2 overflow-hidden rounded-full bg-subtle" aria-hidden="true">
                  <span className={cn('block h-full rounded-full', i === 0 ? 'bg-accent' : 'bg-accent-line')} style={{ width: `${(language.comments / mostComments) * 100}%` }} />
                </span>
              </li>
            ))}
          </ul>
          <ActionLink href="/brand">{t('setInBrand')}</ActionLink>
        </article>

        <article className={cn(CARD, 'bg-highlight-subtle lg:col-span-2')}>
          <h3 className="text-heading">{t('recipe')}</h3>
          <ol className="flex list-decimal flex-col gap-1 pl-5 text-body">
            <li>{t('recipe1')}</li>
            <li>{t('recipe2')}</li>
            <li>{t('recipe3')}</li>
          </ol>
          <p className="text-caption text-ink-secondary">{t('recipeNote')}</p>
          <ActionLink href="/calendar">{t('planWeek')}</ActionLink>
        </article>
      </div>
    </section>
  );
}
