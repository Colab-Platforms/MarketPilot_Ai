'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Clapperboard, Film, Images, Users } from 'lucide-react';
import type { ReelProject, ReelVisual, ReelVisualKind } from '@marketpilot/contracts';
import { Alert, Button, Card, ConfirmDialog } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { AnimaticPlayer } from './animatic-player';
import { useDrawVisuals } from './reel-api';

const needsDrawing = (v: ReelVisual) => !v.drawing && (v.current === null || v.outdated);
const isReady = (v: ReelVisual) => v.current !== null && !v.outdated && !v.drawing;

// Keyframes follow the portraits, so a person looks the same in every scene.
export function portraitsReady(reel: ReelProject): boolean {
  return reel.visuals.portraits.every((p) => p.current !== null && !p.drawing);
}

export function PicturesBar({ reel }: { reel: ReelProject }) {
  const t = useTranslations('reels.pictures');
  const dollars = (amount: number) => t('cost', { amount: amount.toFixed(2) });
  const draw = useDrawVisuals(reel.id);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [confirmRender, setConfirmRender] = useState(false);
  const { visuals } = reel;
  const portraitsToDraw = visuals.portraits.filter(needsDrawing).length;
  const keyframesToDraw = visuals.keyframes.filter(needsDrawing).length;
  const drawn = visuals.keyframes.filter((k) => k.current !== null).length;
  const rendered = visuals.clips.filter((c) => c.current !== null).length;
  const ready = portraitsReady(reel);

  // Clips are rendered for every scene that lacks an up-to-date one, at the model's minimum length.
  const clipScenes = reel.scenes.filter((_, i) => {
    const clip = visuals.clips[i];
    return clip ? needsDrawing(clip) && !clip.review : false;
  });
  const clipSeconds = clipScenes.reduce(
    (sum, s) => sum + Math.max(s.durationSeconds, visuals.minClipSeconds),
    0,
  );
  // The provider bills each clip as at least a few seconds, so short scenes cost more per second.
  const billedSeconds = clipScenes.reduce(
    (sum, s) => sum + Math.max(s.durationSeconds, visuals.minClipSeconds, visuals.minBilledSeconds),
    0,
  );
  const clipCost = dollars(billedSeconds * visuals.videoCostPerSecondUsd);
  const keyframesReady = visuals.keyframes.length > 0 && visuals.keyframes.every(isReady);

  if (!visuals.available) {
    return <Alert tone="info">{t('notSetUp')}</Alert>;
  }

  const start = (kind: ReelVisualKind) =>
    draw.mutate({ kind, idempotencyKey: crypto.randomUUID() });

  return (
    <Card className="flex flex-col gap-3">
      <div className="flex flex-col gap-1">
        <h3 className="text-label text-ink">{t('title')}</h3>
        <p className="text-caption text-ink-secondary">
          {t('body')}
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        {portraitsToDraw > 0 ? (
          <Button
            loading={draw.isPending && draw.variables?.kind === 'portraits'}
            disabled={draw.isPending}
            onClick={() => start('portraits')}
          >
            <Users className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {t('drawCast', { count: portraitsToDraw, cost: dollars(portraitsToDraw * visuals.imageCostUsd) })}
          </Button>
        ) : null}
        {keyframesToDraw > 0 ? (
          <Button
            variant={portraitsToDraw > 0 ? 'secondary' : 'primary'}
            loading={draw.isPending && draw.variables?.kind === 'keyframes'}
            disabled={draw.isPending || !ready}
            onClick={() => start('keyframes')}
          >
            <Images className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {t('drawKeyframes', { count: keyframesToDraw, cost: dollars(keyframesToDraw * visuals.imageCostUsd) })}
          </Button>
        ) : null}
        {visuals.videoAvailable && clipScenes.length > 0 ? (
          <Button
            variant={keyframesToDraw > 0 || portraitsToDraw > 0 ? 'secondary' : 'primary'}
            loading={draw.isPending && draw.variables?.kind === 'clips'}
            disabled={draw.isPending || !keyframesReady}
            onClick={() => setConfirmRender(true)}
          >
            <Film className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {t('renderClips', { count: clipScenes.length, cost: clipCost })}
          </Button>
        ) : null}
        {drawn > 0 ? (
          <Button variant="secondary" onClick={() => setPreviewOpen(true)}>
            <Clapperboard className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {rendered > 0
              ? t('previewClips', { rendered, total: visuals.clips.length })
              : t('previewFrames', { drawn, total: visuals.keyframes.length })}
          </Button>
        ) : null}
      </div>
      {!ready && keyframesToDraw > 0 ? (
        <p className="text-caption text-ink-secondary">
          {t('keyframesLocked')}
        </p>
      ) : null}
      {visuals.videoAvailable && clipScenes.length > 0 && !keyframesReady ? (
        <p className="text-caption text-ink-secondary">
          {t('clipsLocked')}
        </p>
      ) : null}
      {draw.isError ? (
        <Alert tone="danger">
          {draw.error instanceof ApiError ? draw.error.message : t('startFailed')}
        </Alert>
      ) : null}
      <ConfirmDialog
        open={confirmRender}
        onOpenChange={setConfirmRender}
        title={t('confirmTitle', { count: clipScenes.length })}
        description={t('confirmBody', { seconds: clipSeconds, cost: clipCost, billed: visuals.minBilledSeconds })}
        confirmLabel={t('confirmLabel')}
        onConfirm={() => start('clips')}
      />
      <AnimaticPlayer reel={reel} open={previewOpen} onOpenChange={setPreviewOpen} />
    </Card>
  );
}
