'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import type {
  CreateImageGenerationInput,
  DailyIdea,
  ImageGeneration,
  PostPrefill,
} from '@marketpilot/contracts';
import { Alert, Skeleton } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';
import type { CreatePrefill } from './create-prefill';
import { CreateHeader } from './create-tabs';
import type { IdeaSeed } from './idea-seed';
import { IdeasRow } from './ideas-row';
import { useOfferings } from './use-offerings';
import { ImageForm } from './image-form';
import { LatestBatch, RecentImages } from './image-results';
import { useCreateImageGeneration, useImageGenerations } from './studio-api';
import { StrategyPrompt } from '@/features/strategy/strategy-prompt';

const GENERATE_ROLES = new Set(['owner', 'admin', 'manager', 'creator']);

const retryInput = (g: ImageGeneration): CreateImageGenerationInput => ({
  brief: g.brief,
  format: g.format,
  productId: g.productId,
  headline: g.headline,
  subheading: g.subheading,
  buttonText: g.buttonText,
  slides: g.slides,
  design: g.design,
  showLogo: g.showLogo,
  variants: g.variants,
  headlineFont: g.headlineFont,
  subheadingFont: g.subheadingFont,
  headlineFontName: g.headlineFontName,
  subheadingFontName: g.subheadingFontName,
  sourceImageId: g.sourceImageId,
});

function PanelSkeleton() {
  const t = useTranslations('create.page');
  return (
    <div
      className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5"
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">{t('loading')}</span>
      <Skeleton className="h-control w-1/2" />
      <Skeleton className="h-tile w-full" />
      <Skeleton className="h-control-lg w-full" />
    </div>
  );
}

export function CreatePage({ prefill = null }: { prefill?: CreatePrefill | null }) {
  const t = useTranslations('create');
  const role = useAuthStore((state) => state.context?.role);
  const canGenerate = role ? GENERATE_ROLES.has(role) : false;
  const generations = useImageGenerations();
  const { offerings, isPending: offeringsPending } = useOfferings(canGenerate);
  const create = useCreateImageGeneration();
  const [retryingId, setRetryingId] = useState<string | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [seed, setSeed] = useState<(IdeaSeed<PostPrefill> & { ideaId: string }) | null>(null);

  function applyIdea(idea: DailyIdea) {
    if (idea.prefill.kind !== 'post') return;
    setSeed({ id: crypto.randomUUID(), ideaId: idea.id, title: idea.title, prefill: idea.prefill });
    document
      .getElementById('create-settings')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const submit = (body: CreateImageGenerationInput, retryOf: string | null = null) => {
    setRetryingId(retryOf);
    // A new batch goes to the top of the results, so it is the one in view.
    create.mutate(
      { body, idempotencyKey: crypto.randomUUID() },
      { onSuccess: () => setSelectedId(null) },
    );
  };
  const error = create.error instanceof ApiError ? create.error : null;
  const available = generations.data?.available ?? true;
  const defaults = generations.data?.defaults;
  const list = generations.data?.generations ?? [];
  const focused = list.find((g) => g.id === selectedId) ?? list[0] ?? null;

  function settings() {
    if (!canGenerate)
      return (
        <Alert tone="info">
          {t('page.roleCannotCreate')}
        </Alert>
      );
    if (!available)
      return <Alert tone="info">{t('page.notSetUp')}</Alert>;
    // The form reads its starting values once, so a prefill waits for the catalogue.
    if (!defaults || (prefill && offeringsPending)) return <PanelSkeleton />;
    return (
      <ImageForm
        defaults={defaults}
        offerings={offerings}
        submitting={create.isPending}
        error={
          create.isError
            ? (error?.message ?? t('page.startFailed'))
            : null
        }
        fieldErrors={error?.fields ?? {}}
        onSubmit={(body) => submit(body)}
        prefill={prefill}
        seed={seed}
        onClearSeed={() => setSeed(null)}
      />
    );
  }

  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-6">
      <CreateHeader description={t('header.imagesDescription')} />

      <StrategyPrompt />

      <IdeasRow
        kind="post"
        canUse={canGenerate && available}
        pickedId={seed?.ideaId ?? null}
        onUse={applyIdea}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div id="create-settings" className="scroll-mt-24 lg:col-span-5 xl:col-span-4">
          {settings()}
        </div>

        <div className="flex min-w-0 flex-col gap-6 lg:col-span-7 xl:col-span-8">
          {generations.isPending ? (
            <PanelSkeleton />
          ) : generations.isError ? (
            <Alert tone="danger">
              {t('page.loadError')}{' '}
              <button
                type="button"
                className="underline underline-offset-2"
                onClick={() => void generations.refetch()}
              >
                {t('page.tryAgain')}
              </button>
            </Alert>
          ) : (
            <>
              <LatestBatch
                generation={focused}
                canEdit={canGenerate && available}
                isNewest={focused?.id === list[0]?.id}
                retrying={create.isPending && retryingId === focused?.id}
                onRetry={(failed) => submit(retryInput(failed), failed.id)}
              />
              <RecentImages
                generations={list.filter((g) => g.id !== focused?.id)}
                selectedId={selectedId}
                onSelect={setSelectedId}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}
