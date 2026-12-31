'use client';

import { useTranslations } from 'next-intl';
import {
  PILLAR_CATEGORY_INFO,
  SCHEDULE_WEEKS,
  buildSchedule,
  isPillarRunning,
  type BrandStrategy,
  type PillarGroup,
  type StrategyDocument,
} from '@marketpilot/contracts';
import { Badge, Card } from '@marketpilot/ui';
import type { Weekday } from './strategy-text';

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <Card className="flex break-inside-avoid flex-col gap-3 print:border-0 print:p-0">
      <h2 className="text-heading">{title}</h2>
      {children}
    </Card>
  );
}

const Bullets = ({ items }: { items: string[] }) => (
  <ul className="list-disc pl-5 text-body">
    {items.map((item) => (
      <li key={item}>{item}</li>
    ))}
  </ul>
);

function Labelled({ label, value }: { label: string; value: string }) {
  if (!value) return null;
  return (
    <p className="text-body">
      <span className="font-semibold">{label}: </span>
      {value}
    </p>
  );
}

function Standing({ document }: { document: StrategyDocument }) {
  const t = useTranslations('strategy.document');
  return (
    <Section title={t('standing')}>
      <div className="flex flex-wrap gap-2">
        <Badge tone="accent">{t(`stage.${document.stage}`)}</Badge>
        {document.followers.map((f) => (
          <Badge key={f.platform}>{t('followers', { platform: f.platform, count: f.count })}</Badge>
        ))}
      </div>
      {document.followers.length ? <p className="text-caption text-ink-secondary">{t('typed')}</p> : null}
      <p className="text-body">{document.summary}</p>
      {document.gaps.length ? <Bullets items={document.gaps} /> : null}
    </Section>
  );
}

function Positioning({ document }: { document: StrategyDocument }) {
  const t = useTranslations('strategy.document');
  return (
    <Section title={t('positioning')}>
      <p className="text-body">{document.positioning}</p>
      {document.competitors.length ? (
        <>
          <h3 className="text-label text-ink-secondary">{t('competitors')}</h3>
          <ul className="flex flex-col gap-2 text-body">
            {document.competitors.map((c) => (
              <li key={c.name}>
                <span className="font-semibold">{c.name}</span>
                {c.positioning ? ` — ${c.positioning}` : ''}
                {c.priceRange ? ` (${c.priceRange})` : ''}
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="text-caption text-ink-secondary">{t('noCompetitors')}</p>
      )}
    </Section>
  );
}

export function PillarSummary({ document }: { document: StrategyDocument }) {
  const t = useTranslations('strategy.document');
  return (
    <Section title={t('pillars')}>
      <ul className="flex list-none flex-col gap-4">
        {document.pillars.map((pillar) => (
          <li key={pillar.key} className="flex break-inside-avoid flex-col gap-1 border-l-2 border-accent pl-3">
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-label">{pillar.name}</h3>
              <Badge>{t(`category.${pillar.category}`)}</Badge>
              {isPillarRunning(pillar) ? null : <Badge tone="warning">{t('paused')}</Badge>}
            </div>
            <p className="text-body text-ink-secondary">{t('perWeek', { images: pillar.imagesPerWeek, carousels: pillar.carouselsPerMonth, reels: pillar.reelsPerMonth })}</p>
            <Labelled label={t('themes')} value={pillar.themes.join(', ')} />
            {pillar.examples.length ? (
              <>
                <p className="text-label">{t('examples')}</p>
                <Bullets items={pillar.examples} />
              </>
            ) : null}
            <Labelled label={t('messaging')} value={pillar.messaging} />
            <Labelled label={t('look')} value={pillar.creativeDirection} />
            <Labelled label={t('why')} value={pillar.why} />
            {pillar.missing.length ? (
              <p className="text-caption text-warning">
                {t('needs', { list: pillar.missing.map((need) => t(`need.${need}`)).join(', ') })}
              </p>
            ) : null}
          </li>
        ))}
      </ul>
    </Section>
  );
}

function Calendar({ document }: { document: StrategyDocument }) {
  const t = useTranslations('strategy');
  const pillars = document.pillars.map((p) => ({ ...p, running: isPillarRunning(p) }));
  const names = new Map(document.pillars.map((p) => [p.key, p.name]));
  return (
    <Section title={t('document.schedule')}>
      <div className="grid gap-4 md:grid-cols-2 print:grid-cols-2">
        {Array.from({ length: SCHEDULE_WEEKS }, (_, week) => (
          <div key={week} className="flex break-inside-avoid flex-col gap-1">
            <h3 className="text-label text-ink-secondary">{t('document.week', { number: week + 1 })}</h3>
            <ul className="flex list-none flex-col gap-1 text-body">
              {buildSchedule(pillars, document.postingDays, week).map((piece, index) => (
                <li key={index} className="flex gap-2">
                  <span className="w-control shrink-0 font-semibold">{t(`form.days.${piece.day as Weekday}`)}</span>
                  <span>
                    {names.get(piece.pillarKey)} · {t(`document.format.${piece.format}`)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </Section>
  );
}

// The whole strategy, as shown on screen and on the printed page.
export function StrategyDocumentView({ strategy }: { strategy: BrandStrategy }) {
  const t = useTranslations('strategy.document');
  const document = strategy.document;
  if (!document) return null;
  const mix = document.pillars.filter(isPillarRunning).reduce<Partial<Record<PillarGroup, number>>>((totals, p) => {
    const { group } = PILLAR_CATEGORY_INFO[p.category];
    totals[group] = (totals[group] ?? 0) + p.imagesPerWeek * SCHEDULE_WEEKS + p.carouselsPerMonth + p.reelsPerMonth;
    return totals;
  }, {});
  const pieces = Object.values(mix).reduce((a, b) => a + b, 0) || 1;
  return (
    <div className="flex flex-col gap-4">
      <Standing document={document} />
      <Positioning document={document} />
      <Section title={t('mix')}>
        <ul className="flex flex-wrap gap-2">
          {Object.entries(mix).map(([group, total]) => (
            <li key={group}>
              <Badge>
                {t(`group.${group as PillarGroup}`)} {Math.round((total / pieces) * 100)}%
              </Badge>
            </li>
          ))}
        </ul>
        <p className="text-body">{t('credits', { count: strategy.estimatedCredits })}</p>
      </Section>
      <PillarSummary document={document} />
      <Calendar document={document} />
      <Section title={t('voice')}>
        <Labelled label={t('tone')} value={document.messaging.voice} />
        <Labelled label={t('storytelling')} value={document.messaging.storytelling} />
        <Labelled label={t('cta')} value={document.messaging.callToAction} />
        <Labelled label={t('look')} value={document.creativeDirection} />
        <Labelled label={t('boosting')} value={document.boostingNote} />
      </Section>
      {document.ownerTodo.length ? (
        <Section title={t('todo')}>
          <Bullets items={document.ownerTodo} />
        </Section>
      ) : null}
    </div>
  );
}
