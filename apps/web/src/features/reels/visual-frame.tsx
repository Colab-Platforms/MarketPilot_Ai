'use client';

import Image from 'next/image';
import { useState } from 'react';
import { Film, ImageIcon, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReelVisual } from '@marketpilot/contracts';
import { Badge, Button, Spinner, cn } from '@marketpilot/ui';

const ASPECT = { portrait: 'aspect-portrait', story: 'aspect-story' } as const;

interface VisualFrameProps {
  visual: ReelVisual | undefined;
  shape: keyof typeof ASPECT;
  alt: string;
  // Null when this picture cannot be drawn yet (no portraits, or the reel is busy).
  onRedraw: (() => void) | null;
  redrawing: boolean;
  onSelect: (takeId: string) => void;
  media?: 'image' | 'video';
  playbackSeconds?: number;
  selecting?: boolean;
  emptyText?: string;
  sceneAction?: { creditLabel: string; blockedReason?: string };
}

export function VisualFrame({
  visual,
  shape,
  alt,
  onRedraw,
  redrawing,
  onSelect,
  media = 'image',
  playbackSeconds,
  selecting = false,
  emptyText,
  sceneAction,
}: VisualFrameProps) {
  const t = useTranslations('reels.frame');
  const [previewId, setPreviewId] = useState<string | null>(null);
  const current = visual?.current ?? null;
  const drawing = (visual?.drawing ?? false) || redrawing;
  const earlier = visual?.takes ?? [];
  const preview =
    media === 'video'
      ? (earlier.find((take) => take.id === previewId) ?? visual?.review ?? current)
      : current;
  const words = {
    empty: t(`${media}.empty`),
    working: t(`${media}.working`),
    make: t(`${media}.make`),
    remake: t(`${media}.remake`),
  };

  return (
    <div className="flex flex-col gap-2">
      <div
        className={cn(
          'relative w-full overflow-hidden rounded-md border border-line bg-subtle',
          ASPECT[shape],
          !preview && !drawing && 'border-dashed',
        )}
      >
        {preview && media === 'video' ? (
          <video
            key={preview.id}
            src={
              playbackSeconds === undefined ? preview.url : `${preview.url}#t=0,${playbackSeconds}`
            }
            aria-label={alt}
            loop={playbackSeconds === undefined}
            playsInline
            controls
            preload="metadata"
            onPlay={({ currentTarget: video }) => {
              if (playbackSeconds !== undefined && video.currentTime >= playbackSeconds)
                video.currentTime = 0;
            }}
            onTimeUpdate={({ currentTarget: video }) => {
              if (playbackSeconds !== undefined && video.currentTime > playbackSeconds) {
                video.pause();
                video.currentTime = playbackSeconds;
              }
            }}
            className="h-full w-full object-cover"
          />
        ) : current ? (
          <Image src={current.url} alt={alt} fill unoptimized className="object-cover" />
        ) : (
          <div className="flex h-full flex-col items-center justify-center gap-1 px-2 text-center">
            {emptyText && !drawing ? (
              <p className="mb-6 text-label font-semibold text-ink">{emptyText}</p>
            ) : null}
            {media === 'video' ? (
              <Film className="size-5 text-ink-tertiary" strokeWidth={1.5} aria-hidden="true" />
            ) : (
              <ImageIcon
                className="size-5 text-ink-tertiary"
                strokeWidth={1.5}
                aria-hidden="true"
              />
            )}
            {!drawing ? (
              <span className="text-caption text-ink-tertiary">{words.empty}</span>
            ) : null}
          </div>
        )}
        {preview &&
        !drawing &&
        (media === 'video' ? preview.matchesScene === false : visual?.outdated) ? (
          <Badge tone="warning" className="absolute left-2 top-2">
            {t('outdated')}
          </Badge>
        ) : null}
        {drawing ? (
          <div
            className="absolute inset-0 flex flex-col items-center justify-center gap-1"
            role="status"
            aria-live="polite"
          >
            <div className="absolute inset-0 bg-surface opacity-70" aria-hidden="true" />
            <Spinner className="relative size-4" />
            <span className="relative text-caption text-ink">{words.working}</span>
          </div>
        ) : null}
      </div>

      {onRedraw || sceneAction ? (
        <Button
          type="button"
          variant={sceneAction ? 'secondary' : 'ghost'}
          size={sceneAction ? 'md' : 'sm'}
          className={sceneAction ? 'w-full rounded-lg' : 'self-start'}
          disabled={!onRedraw || drawing}
          loading={drawing && Boolean(sceneAction)}
          onClick={() => {
            setPreviewId(null);
            onRedraw?.();
          }}
        >
          <RefreshCw className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
          {sceneAction && media === 'image'
            ? t(preview ? 'redrawScene' : 'drawScene')
            : preview
              ? words.remake
              : words.make}
          {sceneAction ? ` · ${sceneAction.creditLabel}` : null}
        </Button>
      ) : null}
      {!onRedraw && !drawing && sceneAction?.blockedReason ? (
        <p className="text-caption text-ink-secondary">{sceneAction.blockedReason}</p>
      ) : null}
      {visual?.failure && !drawing ? (
        <p className="text-caption text-danger">{visual.failure}</p>
      ) : null}
      {preview?.warning && !drawing ? (
        <p className="text-caption text-ink-secondary">{preview.warning}</p>
      ) : null}

      {earlier.length > 1 ? (
        <ul
          className="flex flex-wrap gap-1"
          aria-label={t(media === 'video' ? 'clipTakes' : 'earlier')}
        >
          {earlier.map((take, i) => {
            const selected = take.id === preview?.id;
            return (
              <li key={take.id}>
                <button
                  type="button"
                  aria-pressed={selected}
                  aria-label={t(media === 'video' ? 'previewVersion' : 'useVersion', {
                    number: earlier.length - i,
                  })}
                  onClick={() => {
                    if (media === 'video') setPreviewId(take.id);
                    else if (!selected) onSelect(take.id);
                  }}
                  className={cn(
                    'relative flex h-control-sm w-control-sm items-center justify-center overflow-hidden rounded-sm border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                    selected ? 'border-accent ring-1 ring-accent' : 'border-line',
                  )}
                >
                  {media === 'video' ? (
                    <span className="text-caption text-ink">{earlier.length - i}</span>
                  ) : (
                    <Image src={take.url} alt="" fill unoptimized className="object-cover" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
      ) : null}

      {media === 'video' && preview && preview.matchesScene !== false ? (
        preview.id === current?.id ? (
          <span className="text-caption text-ink-secondary">Selected for the reel</span>
        ) : (
          <Button
            variant="secondary"
            size="sm"
            className="self-start"
            loading={selecting}
            onClick={() => onSelect(preview.id)}
          >
            Use this take
          </Button>
        )
      ) : null}
    </div>
  );
}
