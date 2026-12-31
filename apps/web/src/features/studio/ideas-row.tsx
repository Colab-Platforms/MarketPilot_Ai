'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import {
  ArrowRight,
  CalendarHeart,
  Check,
  Leaf,
  Lightbulb,
  Package,
  Swords,
  TrendingUp,
  type LucideIcon,
} from 'lucide-react';
import {
  type DailyIdea,
  type IdeaKind,
  type IdeaReasonType,
} from '@marketpilot/contracts';
import { Badge, Button, Dialog, Skeleton, cn } from '@marketpilot/ui';
import { useAuthStore } from '@/lib/auth-store';
import { useDismissIdea, useIdeas, useRebuildIdeas, useUseIdea } from './ideas-api';

const REASON_ICONS: Record<IdeaReasonType, LucideIcon> = {
  trend: TrendingUp,
  occasion: CalendarHeart,
  competitor: Swords,
  season: Leaf,
  evergreen: Lightbulb,
};

const REASON_TONES: Record<IdeaReasonType, string> = {
  trend: 'bg-info-subtle text-info',
  occasion: 'bg-highlight-subtle text-highlight-text',
  competitor: 'bg-accent-subtle text-accent',
  season: 'bg-success-subtle text-success',
  evergreen: 'bg-subtle text-ink-secondary',
};

function ReasonTag({ idea }: { idea: DailyIdea }) {
  const t = useTranslations('create.ideas');
  const Icon = REASON_ICONS[idea.whyNow.type];
  return (
    <span
      className={cn(
        'inline-flex h-6 items-center gap-1 rounded-full px-2 text-caption font-semibold',
        REASON_TONES[idea.whyNow.type],
      )}
      title={t(`reason.${idea.whyNow.type}`)}
    >
      <Icon className="size-3" strokeWidth={2.2} aria-hidden="true" />
      {idea.whyNow.label || t(`reason.${idea.whyNow.type}`)}
    </span>
  );
}

interface IdeaCardProps {
  idea: DailyIdea;
  picked: boolean;
  canUse: boolean;
  onUse: () => void;
  onDetails: () => void;
}

function IdeaCard({ idea, picked, canUse, onUse, onDetails }: IdeaCardProps) {
  const t = useTranslations('create.ideas');
  const used = idea.status === 'used';
  const marked = picked || used;
  const label = picked ? t('inUse') : used ? t('used') : t('use');
  return (
    <li
      className={cn(
        'flex w-tile shrink-0 snap-start flex-col gap-2 rounded-xl border bg-surface p-4 md:w-auto',
        picked ? 'border-accent ring-1 ring-accent' : 'border-line',
      )}
    >
      <div className="flex flex-wrap items-center gap-2">
        <ReasonTag idea={idea} />
        <Badge className="font-medium">{idea.format}</Badge>
        {idea.pillar ? <Badge tone="accent">{idea.pillar}</Badge> : null}
        {idea.prefill.kind === 'post' && idea.prefill.slides ? (
          <Badge tone="accent">{t('carousel', { count: idea.prefill.slides })}</Badge>
        ) : null}
        {idea.planned ? <Badge tone="success">{t('planned')}</Badge> : null}
      </div>
      <h3 className="text-heading">{idea.title}</h3>
      <p className="line-clamp-3 text-body text-ink-secondary">{idea.hook}</p>
      {idea.productName ? (
        <span className="mt-auto flex items-center gap-1 truncate text-caption font-medium text-ink-tertiary">
          <Package className="size-3 shrink-0" strokeWidth={2} aria-hidden="true" />
          <span className="truncate">{idea.productName}</span>
        </span>
      ) : null}
      <div className={cn('flex items-center gap-2 pt-1', !idea.productName && 'mt-auto')}>
        <Button
          variant="ghost"
          className="min-h-touch flex-1 px-2 font-semibold text-accent"
          aria-haspopup="dialog"
          aria-label={t('detailsAria', { title: idea.title })}
          onClick={onDetails}
        >
          {t('details')}
        </Button>
        {canUse ? (
          <Button
            variant={marked ? 'secondary' : 'primary'}
            className="min-h-touch flex-1"
            aria-label={t('useAria', { state: used ? 'used' : 'new', title: idea.title })}
            aria-pressed={picked}
            onClick={onUse}
          >
            {marked ? <Check className="size-4" strokeWidth={2.4} aria-hidden="true" /> : null}
            {label}
            {marked ? null : <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />}
          </Button>
        ) : null}
      </div>
    </li>
  );
}

function IdeaDetails({
  idea,
  kind,
  canUse,
  onClose,
  onUse,
}: {
  idea: DailyIdea | null;
  kind: IdeaKind;
  canUse: boolean;
  onClose: () => void;
  onUse: (idea: DailyIdea) => void;
}) {
  const t = useTranslations('create.ideas');
  const dismiss = useDismissIdea(kind);
  const what =
    idea?.prefill.kind === 'post'
      ? idea.prefill.brief
      : idea?.prefill.kind === 'reel'
        ? idea.prefill.notes
        : '';
  return (
    <Dialog
      open={idea !== null}
      onOpenChange={(open) => (open ? null : onClose())}
      title={idea?.title ?? ''}
      description={idea?.format}
    >
      {idea ? (
        <div className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <ReasonTag idea={idea} />
            {idea.productName ? (
              <Badge className="font-medium">{idea.productName}</Badge>
            ) : (
              <Badge>{t('aboutBrand')}</Badge>
            )}
          </div>
          <section className="flex flex-col gap-1">
            <h3 className="text-label text-ink-secondary">{t('whyStop')}</h3>
            <p className="text-body">{idea.hook}</p>
          </section>
          <section className="flex flex-col gap-1">
            <h3 className="text-label text-ink-secondary">
              {kind === 'post' ? t('whatImageShows') : t('theReel')}
            </h3>
            <p className="text-body">{what}</p>
          </section>
          {idea.prefill.kind === 'post' && idea.prefill.headline ? (
            <section className="flex flex-col gap-1">
              <h3 className="text-label text-ink-secondary">{t('wordsOnImage')}</h3>
              <p className="text-body">“{idea.prefill.headline}”</p>
            </section>
          ) : null}
          {dismiss.isError ? (
            <p className="text-caption text-danger">{t('hideError')}</p>
          ) : null}
          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-4">
            {canUse ? (
              <Button
                variant="ghost"
                className="min-h-touch text-ink-secondary"
                loading={dismiss.isPending}
                onClick={() => dismiss.mutate(idea.id, { onSuccess: onClose })}
              >
                {t('notForMe')}
              </Button>
            ) : (
              <span />
            )}
            {canUse ? (
              <Button
                className="min-h-touch"
                onClick={() => {
                  onUse(idea);
                  onClose();
                }}
              >
                {t('useThis')}
                <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
              </Button>
            ) : null}
          </div>
        </div>
      ) : null}
    </Dialog>
  );
}

interface IdeasRowProps {
  kind: IdeaKind;
  canUse: boolean;
  pickedId: string | null;
  // Fills the settings panel. The idea is also marked used on the server.
  onUse: (idea: DailyIdea) => void;
}

// "Post ideas for today" / "Reel ideas for today" (docs/DAILY_IDEAS.md).
export function IdeasRow({ kind, canUse, pickedId, onUse }: IdeasRowProps) {
  const t = useTranslations('create.ideas');
  const query = useIdeas(kind);
  const markUsed = useUseIdea(kind);
  const rebuild = useRebuildIdeas(kind);
  const role = useAuthStore((state) => state.context?.role);
  const canRebuild = role === 'owner' || role === 'admin';
  const [details, setDetails] = useState<DailyIdea | null>(null);
  const data = query.data;

  // No model set up, or the request failed: Create works as before without the row.
  if (query.isError || (data && !data.available)) return null;

  const batch = data?.batch ?? null;
  // The server queues today's batch on the visit that asks for it, so a null batch after an answer
  // means this plan does not include another day of ideas, not that one is on its way.
  const notIncluded = Boolean(data) && !batch;
  const building = !data || batch?.status === 'queued' || batch?.status === 'running';
  const ideas = batch?.ideas ?? [];
  const title = kind === 'post' ? t('titlePost') : t('titleReel');

  function use(idea: DailyIdea) {
    onUse(idea);
    markUsed.mutate(idea.id);
  }

  return (
    <section aria-labelledby={`ideas-${kind}`} className="flex flex-col gap-3">
      <h2
        id={`ideas-${kind}`}
        className="flex flex-wrap items-baseline gap-x-2 font-display text-title font-bold"
      >
        {title}
        <span className="font-sans text-body font-medium text-ink-tertiary">
          {t('everyMorning')}
        </span>
      </h2>

      {building ? (
        <div role="status" aria-live="polite" className="flex flex-col gap-2">
          <span className="text-body text-ink-secondary">
            {t('building')}
          </span>
          <ul
            className="-mx-4 flex list-none gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:px-0 xl:grid-cols-4"
            aria-hidden="true"
          >
            {Array.from({ length: 4 }, (_, i) => (
              <li key={i} className="w-tile shrink-0 md:w-auto">
                <Skeleton className="h-tile w-full rounded-xl" />
              </li>
            ))}
          </ul>
        </div>
      ) : notIncluded ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-line-strong bg-surface px-5 py-4">
          <p className="min-w-0 flex-1 text-body text-ink-secondary">{t('notIncluded')}</p>
          <Link
            href="/settings#billing"
            className="flex min-h-touch items-center rounded-lg px-3 text-body font-semibold text-accent hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {t('seePlans')}
          </Link>
        </div>
      ) : batch?.status === 'failed' || ideas.length === 0 ? (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-dashed border-line-strong bg-surface px-5 py-4">
          <p className="min-w-0 flex-1 text-body text-ink-secondary">
            {batch?.message ??
              (ideas.length === 0 && batch?.status === 'ready'
                ? t('allUsed')
                : t('none'))}
          </p>
          {batch?.status === 'failed' && canRebuild ? (
            <Button variant="secondary" size="sm" loading={rebuild.isPending} onClick={() => rebuild.mutate()}>
              {t('retryNow')}
            </Button>
          ) : null}
        </div>
      ) : (
        <ul className="-mx-4 flex snap-x list-none gap-3 overflow-x-auto px-4 pb-1 md:mx-0 md:grid md:grid-cols-2 md:px-0 xl:grid-cols-4">
          {ideas.map((idea) => (
            <IdeaCard
              key={idea.id}
              idea={idea}
              picked={idea.id === pickedId}
              canUse={canUse}
              onUse={() => use(idea)}
              onDetails={() => setDetails(idea)}
            />
          ))}
        </ul>
      )}

      <IdeaDetails
        idea={details}
        kind={kind}
        canUse={canUse}
        onClose={() => setDetails(null)}
        onUse={use}
      />
    </section>
  );
}
