'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Clapperboard, Play } from 'lucide-react';
import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type { CreateReelInput, DailyIdea, ReelPrefill, ReelSummary } from '@marketpilot/contracts';
import { Alert, Skeleton, cn } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { useFormatters } from '@/features/dashboard/format';
import { useAuthStore } from '@/lib/auth-store';
import { useOfferings } from '@/features/studio/use-offerings';
import { CreateHeader } from '@/features/studio/create-tabs';
import type { IdeaSeed } from '@/features/studio/idea-seed';
import { IdeasRow } from '@/features/studio/ideas-row';
import { ReelBriefForm } from './reel-brief-form';
import { ReelStatusChip } from './reel-status-chip';
import { useCreateReel, useReels } from './reel-api';

const PLAN_ROLES = new Set(['owner', 'admin', 'manager', 'creator']);
const THUMB_TONES = [
  'bg-accent-subtle text-accent',
  'bg-highlight-subtle text-highlight-text',
  'bg-success-subtle text-success',
];

function PanelSkeleton() {
  const t = useTranslations('reels.page');
  return (
    <div
      className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5"
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">{t('loading')}</span>
      <Skeleton className="h-control w-1/2" />
      <Skeleton className="h-tile w-full" />
    </div>
  );
}

function ReelCard({ reel, index }: { reel: ReelSummary; index: number }) {
  const t = useTranslations('reels.page');
  const format = useFormatters();
  const title = reel.title ?? t('reelFor', { product: reel.productName });
  return (
    <li>
      <Link
        href={`/create/reels/${reel.id}`}
        aria-label={t('open', { title })}
        className="flex items-center gap-4 rounded-xl border border-line bg-surface p-3 transition-colors duration-fast ease-standard hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span
          aria-hidden="true"
          className={cn(
            'flex aspect-story w-12 shrink-0 items-center justify-center rounded-md',
            THUMB_TONES[index % THUMB_TONES.length],
          )}
        >
          <Play className="size-5" strokeWidth={2} fill="currentColor" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-body font-semibold">{title}</span>
          <span className="truncate text-caption text-ink-tertiary">
            {reel.productName}
            {reel.sceneCount > 0 ? ` · ${t('scenes', { count: reel.sceneCount })}` : ''} ·{' '}
            {format.shortDate(new Date(reel.createdAt))}
          </span>
          <span>
            <ReelStatusChip status={reel.status} />
          </span>
        </span>
        <ChevronRight
          className="size-5 shrink-0 text-ink-tertiary"
          strokeWidth={2}
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}

export function ReelsPage() {
  const t = useTranslations('reels.page');
  const router = useRouter();
  const role = useAuthStore((state) => state.context?.role);
  const canPlan = role ? PLAN_ROLES.has(role) : false;
  const reels = useReels();
  const { offerings, isPending: catalogueLoading } = useOfferings(canPlan);
  const create = useCreateReel();
  const [seed, setSeed] = useState<(IdeaSeed<ReelPrefill> & { ideaId: string }) | null>(null);

  function applyIdea(idea: DailyIdea) {
    if (idea.prefill.kind !== 'reel') return;
    setSeed({ id: crypto.randomUUID(), ideaId: idea.id, title: idea.title, prefill: idea.prefill });
    document
      .getElementById('create-settings')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const submit = (body: CreateReelInput) =>
    create.mutate(
      { body, idempotencyKey: crypto.randomUUID() },
      { onSuccess: (reel) => router.push(`/create/reels/${reel.id}`) },
    );
  const error = create.error instanceof ApiError ? create.error : null;

  function settings() {
    if (!canPlan)
      return (
        <Alert tone="info">
          {t('roleCannotPlan')}
        </Alert>
      );
    if (reels.data && !reels.data.available)
      return <Alert tone="info">{t('notSetUp')}</Alert>;
    if (!reels.data || catalogueLoading) return <PanelSkeleton />;
    if (offerings.length === 0) {
      return (
        <Alert tone="info">
          {t.rich('needProduct', {
            link: (chunks) => (
              <Link href="/brand#products" className="underline underline-offset-2">
                {chunks}
              </Link>
            ),
          })}
        </Alert>
      );
    }
    return (
      <ReelBriefForm
        offerings={offerings}
        defaults={reels.data.defaults}
        submitting={create.isPending}
        error={
          create.isError
            ? (error?.message ?? t('startFailed'))
            : null
        }
        fieldErrors={error?.fields ?? {}}
        onSubmit={submit}
        seed={seed}
        onClearSeed={() => setSeed(null)}
      />
    );
  }

  const list = reels.data?.reels ?? [];

  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-6">
      <CreateHeader description={t('description')} />

      <IdeasRow
        kind="reel"
        canUse={canPlan && Boolean(reels.data?.available) && offerings.length > 0}
        pickedId={seed?.ideaId ?? null}
        onUse={applyIdea}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div id="create-settings" className="scroll-mt-24 lg:col-span-4 xl:col-span-3">
          {settings()}
        </div>

        <section
          aria-labelledby="your-reels"
          className="flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-surface p-5 lg:col-span-8 xl:col-span-9"
        >
          <div className="flex items-baseline justify-between gap-2">
            <h2 id="your-reels" className="font-display text-title font-bold">
              {t('yourReels')}
            </h2>
            {list.length > 0 ? (
              <span className="text-body text-ink-tertiary">{list.length}</span>
            ) : null}
          </div>
          {reels.isPending ? (
            <PanelSkeleton />
          ) : reels.isError ? (
            <Alert tone="danger">
              {t('loadError')}{' '}
              <button
                type="button"
                className="underline underline-offset-2"
                onClick={() => void reels.refetch()}
              >
                {t('tryAgain')}
              </button>
            </Alert>
          ) : list.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-strong bg-surface px-6 py-16 text-center">
              <span
                aria-hidden="true"
                className="flex size-12 items-center justify-center rounded-full bg-accent-subtle text-accent"
              >
                <Clapperboard className="size-6" strokeWidth={2} />
              </span>
              <span className="text-heading">{t('emptyTitle')}</span>
              <span className="max-w-prose text-body text-ink-secondary">
                {t('emptyBody')}
              </span>
            </div>
          ) : (
            <ul className="grid list-none grid-cols-1 gap-3 p-0 lg:grid-cols-2 2xl:grid-cols-3">
              {list.map((reel, i) => (
                <ReelCard key={reel.id} reel={reel} index={i} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
