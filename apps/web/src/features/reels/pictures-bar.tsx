'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Film, Images, Layers, Play, Users } from 'lucide-react';
import type { ReelProject, ReelVisual, ReelVisualKind } from '@marketpilot/contracts';
import { Alert, Button, Card, ConfirmDialog } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { AnimaticPlayer } from './animatic-player';
import { useAssembleReel, useDrawVisuals } from './reel-api';
import { REEL_CLIP_CREDITS, REEL_PICTURE_CREDITS } from './reel-credit-rates';

const needsDrawing = (v: ReelVisual) => !v.drawing && (v.current === null || v.outdated);
const isReady = (v: ReelVisual) => v.current !== null && !v.outdated && !v.drawing;

function pendingClipScenes(reel: ReelProject) {
  const clips = new Map(reel.visuals.clips.map((clip) => [clip.subject, clip]));
  return reel.scenes.filter((scene) => {
    const clip = clips.get(scene.id);
    return clip && needsDrawing(clip) && !clip.review;
  });
}

function billedClipCost(reel: ReelProject, scenes = pendingClipScenes(reel)) {
  const { minClipSeconds, minBilledSeconds, videoCostPerSecondUsd } = reel.visuals;
  const billedSeconds = scenes.reduce(
    (sum, scene) => sum + Math.max(scene.durationSeconds, minClipSeconds, minBilledSeconds),
    0,
  );
  return billedSeconds * videoCostPerSecondUsd;
}

export function ReelCreditsCard({ reel }: { reel: ReelProject }) {
  const t = useTranslations('reels.credits');
  const scenes = reel.scenes.length;
  const portraits = reel.cast.length;
  const pictureCredits = (scenes + portraits) * REEL_PICTURE_CREDITS;
  const clipCredits = scenes * REEL_CLIP_CREDITS;
  const rows = [
    {
      label: t('pictures'),
      detail: t('pictureDetail', { scenes, portraits, rate: REEL_PICTURE_CREDITS }),
      value: t('count', { count: pictureCredits }),
      Icon: Images,
    },
    {
      label: t('clips'),
      detail: t('clipDetail', { count: scenes, rate: REEL_CLIP_CREDITS }),
      value: t('count', { count: clipCredits }),
      Icon: Film,
    },
    {
      label: t('finished'),
      detail: t('finishedDetail'),
      value: t('count', { count: 0 }),
      Icon: Layers,
    },
  ];
  return (
    <Card className="flex flex-col gap-3 rounded-xl">
      <h3 className="text-heading">{t('title')}</h3>
      <dl className="divide-y divide-line">
        {rows.map(({ label, detail, value, Icon }) => (
          <div key={label} className="flex items-center justify-between gap-3 py-3">
            <dt className="flex min-w-0 items-center gap-3">
              <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-subtle text-ink-secondary">
                <Icon className="size-4" aria-hidden="true" />
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-body font-semibold">{label}</span>
                <span className="text-caption text-ink-secondary">{detail}</span>
              </span>
            </dt>
            <dd className="shrink-0 text-label tabular-nums">{value}</dd>
          </div>
        ))}
        <div className="flex items-center justify-between gap-3 pt-3 text-body font-semibold">
          <dt>{t('total')}</dt>
          <dd className="shrink-0 tabular-nums">
            {t('count', { count: pictureCredits + clipCredits })}
          </dd>
        </div>
      </dl>
      <p className="text-caption text-ink-secondary">{t('estimateNote')}</p>
    </Card>
  );
}

// Keyframes follow the portraits, so a person looks the same in every scene.
export function portraitsReady(reel: ReelProject): boolean {
  return reel.visuals.portraits.every((p) => p.current !== null && !p.drawing);
}

export function PicturesBar({ reel, compact = false }: { reel: ReelProject; compact?: boolean }) {
  const t = useTranslations('reels.pictures');
  const final = useTranslations('reels.final');
  const credits = useTranslations('reels.credits');
  const dollars = (amount: number) => t('cost', { amount: amount.toFixed(2) });
  const draw = useDrawVisuals(reel.id);
  const assemble = useAssembleReel(reel.id);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmRender, setConfirmRender] = useState(false);
  const { visuals } = reel;
  const portraitsToDraw = visuals.portraits.filter(needsDrawing).length;
  const keyframesToDraw = visuals.keyframes.filter(needsDrawing).length;
  const ready = portraitsReady(reel);

  // Clips are rendered for every scene that lacks an up-to-date one, at the model's minimum length.
  const clipScenes = pendingClipScenes(reel);
  const clipSeconds = clipScenes.reduce(
    (sum, s) => sum + Math.max(s.durationSeconds, visuals.minClipSeconds),
    0,
  );
  // The provider bills each clip as at least a few seconds, so short scenes cost more per second.
  const clipCost = dollars(billedClipCost(reel, clipScenes));
  const keyframesReady = visuals.keyframes.length > 0 && visuals.keyframes.every(isReady);
  const finished = reel.render?.status === 'succeeded' && reel.render.url && !reel.render.outdated;
  const assembling = reel.render?.status === 'queued' || reel.render?.status === 'running';
  const reviewing = visuals.clips.some((clip) => clip.current || clip.review);
  const canAssemble = reel.assembly.available && reel.assembly.blockedBy === null;
  const showAssembly = !finished && (canAssemble || assembling || assemble.isPending);
  const nextDraw =
    visuals.available && portraitsToDraw > 0
      ? {
          kind: 'portraits' as const,
          label: t('drawCastAction', { count: portraitsToDraw }),
          credits: portraitsToDraw * REEL_PICTURE_CREDITS,
          Icon: Users,
        }
      : visuals.available && ready && keyframesToDraw > 0
        ? {
            kind: 'keyframes' as const,
            label: t('drawKeyframesAction', { count: keyframesToDraw }),
            credits: keyframesToDraw * REEL_PICTURE_CREDITS,
            Icon: Images,
          }
        : visuals.videoAvailable && keyframesReady && clipScenes.length > 0
          ? {
              kind: 'clips' as const,
              label: t('renderClipsAction', { count: clipScenes.length }),
              credits: clipScenes.length * REEL_CLIP_CREDITS,
              Icon: Film,
            }
          : null;
  const buttonSize = compact ? 'md' : 'lg';

  const start = (kind: ReelVisualKind) =>
    draw.mutate({ kind, idempotencyKey: crypto.randomUUID() });

  return (
    <div className="flex flex-col gap-2">
      <div className="flex flex-wrap items-center gap-2 sm:justify-end">
        {finished ? (
          <Button
            variant="secondary"
            size={buttonSize}
            className="rounded-lg border-line-strong"
            asChild
          >
            <a href="#finished-reel">{final('preview')}</a>
          </Button>
        ) : (
          <Button
            type="button"
            variant="secondary"
            size={buttonSize}
            className="rounded-lg border-line-strong"
            onClick={() => setPreviewOpen(true)}
          >
            <Play className="size-3" fill="currentColor" aria-hidden="true" />
            {reviewing ? t('previewScenes') : t('playStoryboard')}
          </Button>
        )}
        {showAssembly ? (
          <Button
            type="button"
            size={buttonSize}
            className="rounded-lg"
            loading={assembling || assemble.isPending}
            disabled={!canAssemble || assembling || assemble.isPending}
            onClick={() => assemble.mutate(crypto.randomUUID())}
          >
            <Layers className="size-4" aria-hidden="true" />
            {reel.render?.outdated ? final('assembleAgain') : final('assemble')}
            <span className="border-l border-current/30 pl-2">
              {credits('count', { count: 0 })}
            </span>
          </Button>
        ) : nextDraw ? (
          <Button
            type="button"
            size={buttonSize}
            className="rounded-lg"
            loading={draw.isPending && draw.variables?.kind === nextDraw.kind}
            disabled={draw.isPending}
            onClick={() =>
              nextDraw.kind === 'clips' ? setConfirmRender(true) : start(nextDraw.kind)
            }
          >
            <nextDraw.Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {nextDraw.label}
            <span className="border-l border-current/30 pl-2">
              {credits('count', { count: nextDraw.credits })}
            </span>
          </Button>
        ) : null}
      </div>
      {!compact && !visuals.available ? <Alert tone="info">{t('notSetUp')}</Alert> : null}
      {draw.isError ? (
        <Alert tone="danger">
          {draw.error instanceof ApiError ? draw.error.message : t('startFailed')}
        </Alert>
      ) : null}
      {assemble.isError ? (
        <Alert tone="danger">
          {assemble.error instanceof ApiError ? assemble.error.message : final('startFailed')}
        </Alert>
      ) : null}
      <ConfirmDialog
        open={confirmRender}
        onOpenChange={setConfirmRender}
        title={t('confirmTitle', { count: clipScenes.length })}
        description={t('confirmBody', {
          seconds: clipSeconds,
          cost: clipCost,
          billed: visuals.minBilledSeconds,
        })}
        confirmLabel={t('confirmLabel')}
        onConfirm={() => start('clips')}
      />
      <AnimaticPlayer reel={reel} open={previewOpen} onOpenChange={setPreviewOpen} />
    </div>
  );
}
