'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Check, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { MAX_SCENES, type ReelProject } from '@marketpilot/contracts';
import { Alert, Badge, Button, Card, Skeleton, cn } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { CastCard } from './cast-card';
import { FinalReelCard } from './final-reel-card';
import { IdeasSection } from './ideas-section';
import { ReelCreditsCard } from './pictures-bar';
import { SceneCard } from './scene-card';
import { TransitionPreview, type TransitionClip } from './transition-preview';
import { useAddScene } from './reel-api';

export const REEL_STEPS = ['idea', 'plan', 'pictures', 'clips', 'ready'] as const;

export function reelStage(reel: ReelProject) {
  if (reel.render?.status === 'succeeded' && reel.render.url && !reel.render.outdated) return 4;
  const present = (visual: ReelProject['visuals']['clips'][number]) =>
    visual.drawing || visual.review || (visual.current && !visual.outdated);
  if (reel.visuals.clips.some(present)) return 3;
  if (reel.visuals.portraits.some(present) || reel.visuals.keyframes.some(present)) return 2;
  return 1;
}

export function ReelSteps({ stage }: { stage: number }) {
  const t = useTranslations('reels.storyboard');
  return (
    <ol aria-label={t('progress')} className="grid grid-cols-5 gap-[6px] sm:gap-2">
      {REEL_STEPS.map((step, index) => {
        const complete = index < stage || stage === REEL_STEPS.length - 1;
        return (
          <li
            key={step}
            aria-current={index === stage ? 'step' : undefined}
            className={cn(
              'flex min-w-0 flex-col gap-2 text-caption',
              index === stage ? 'font-semibold text-ink' : 'text-ink-secondary',
            )}
          >
            <span
              className={cn(
                'h-1 w-full rounded-full',
                complete ? 'bg-success' : index === stage ? 'bg-accent' : 'bg-subtle',
              )}
              aria-hidden="true"
            />
            <span className="flex items-center gap-1">
              {complete ? (
                <Check className="size-3 shrink-0" aria-hidden="true" />
              ) : (
                <span aria-hidden="true">{index + 1}.</span>
              )}
              {t(`steps.${step}`)}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export function StoryboardSection({
  reel,
  activeId,
  onSelectScene,
}: {
  reel: ReelProject;
  activeId?: string;
  onSelectScene: (id: string) => void;
}) {
  const t = useTranslations('reels.storyboard');
  const project = useTranslations('reels.project');
  const ideas = useTranslations('reels.ideas');
  const [transition, setTransition] = useState<readonly [TransitionClip, TransitionClip] | null>(
    null,
  );
  const addAtEnd = useAddScene(reel.id);
  const total = reel.scenes.reduce((sum, scene) => sum + scene.durationSeconds, 0);
  const order = reel.scenes.map((scene) => scene.id);
  const offBy = total - reel.lengthSeconds;
  const editable = reel.status === 'storyboard_ready';
  const portraits = new Map(reel.visuals.portraits.map((visual) => [visual.subject, visual]));
  const keyframes = new Map(reel.visuals.keyframes.map((visual) => [visual.subject, visual]));
  const clips = new Map(reel.visuals.clips.map((visual) => [visual.subject, visual]));
  const canDraw = editable && reel.visuals.available;
  const stage = reelStage(reel);
  const hasFinal = editable && Boolean(reel.render);

  function cutClip(index: number): TransitionClip | null {
    const scene = reel.scenes[index];
    if (!scene) return null;
    const visual = clips.get(scene.id);
    const take = visual?.review ?? (visual?.outdated ? null : visual?.current);
    return take
      ? { url: take.url, durationSeconds: scene.durationSeconds, number: index + 1 }
      : null;
  }

  return (
    <div className="flex flex-col gap-4">
      <ReelSteps stage={stage} />

      {editable ? (
        <Alert tone={stage === 4 ? 'success' : 'info'}>
          {stage === 4
            ? t('readyNote')
            : stage === 3
              ? t('reviewClips')
              : stage === 2
                ? t('reviewPictures')
                : project('storyboardNote')}
        </Alert>
      ) : (
        <div className="flex flex-col gap-3" role="status">
          <Alert tone="info">
            {reel.status === 'ideating'
              ? ideas('finding')
              : reel.scenes.length
                ? t('rewriting')
                : t('writing')}
          </Alert>
          <Skeleton className="h-tile w-full" />
        </div>
      )}

      {hasFinal ? <FinalReelCard reel={reel} /> : null}
      {editable ? (
        <div className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
          <Card className="flex min-w-0 flex-col gap-3 rounded-xl lg:col-start-1 lg:row-start-1">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-heading">{t('timeline')}</h3>
              <div className="flex items-center gap-2">
                <span className="text-caption text-ink-secondary">
                  {t('sceneCount', { count: order.length })}
                </span>
                <Badge tone={offBy ? 'warning' : 'neutral'}>
                  {t('total', { total, length: reel.lengthSeconds })}
                </Badge>
              </div>
            </div>
            <div className="flex flex-col gap-1">
              <div
                className="flex justify-between text-caption text-ink-tertiary"
                aria-hidden="true"
              >
                {[0, total / 3, (total * 2) / 3, total].map((seconds, index) => (
                  <span key={index}>{t('secondsShort', { count: Math.round(seconds) })}</span>
                ))}
              </div>
              <ol
                className="grid auto-cols-[minmax(5rem,1fr)] grid-flow-col gap-[6px] overflow-x-auto p-0.5"
                style={{
                  gridTemplateColumns: reel.scenes
                    .map((scene) => `minmax(5rem, ${scene.durationSeconds}fr)`)
                    .join(' '),
                }}
              >
                {reel.scenes.map((scene, index) => {
                  const keyframe = keyframes.get(scene.id);
                  const thumbnail =
                    keyframe && !keyframe.outdated ? keyframe.current?.url : undefined;
                  return (
                    <li key={scene.id} className="min-w-0">
                      <button
                        type="button"
                        aria-pressed={activeId === scene.id}
                        aria-controls={`reel-scene-${scene.id}`}
                        aria-label={t('selectScene', {
                          number: index + 1,
                          seconds: scene.durationSeconds,
                        })}
                        onClick={() => onSelectScene(scene.id)}
                        className={cn(
                          'relative flex h-24 w-full flex-col justify-between gap-2 overflow-hidden rounded-md border bg-subtle p-2 text-left text-caption text-ink hover:border-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent xl:h-[104px]',
                          activeId === scene.id
                            ? 'border-accent ring-1 ring-accent'
                            : 'border-line',
                        )}
                      >
                        {thumbnail ? (
                          <>
                            <Image
                              src={thumbnail}
                              alt=""
                              fill
                              unoptimized
                              className="object-cover"
                            />
                            <span className="absolute inset-0 bg-gradient-to-t from-[#000d] via-[#0003] to-transparent" />
                          </>
                        ) : null}
                        <span className="relative self-start rounded-full bg-surface px-2 font-semibold">
                          {t('sceneTile', { number: index + 1, seconds: scene.durationSeconds })}
                        </span>
                        <span
                          className={cn(
                            'relative line-clamp-2 leading-tight',
                            thumbnail && 'text-[#fff]',
                          )}
                        >
                          {scene.action}
                        </span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <p className="text-caption text-ink-secondary">
                {offBy ? (
                  <>
                    {offBy > 0 ? t('tooLong', { count: offBy }) : t('tooShort', { count: -offBy })}{' '}
                    {t('makeAdd', { length: reel.lengthSeconds })}
                  </>
                ) : (
                  t('fitsTarget', { length: reel.lengthSeconds })
                )}
              </p>
              {order.length < MAX_SCENES ? (
                <Button
                  type="button"
                  variant="secondary"
                  className="border-dashed"
                  size="sm"
                  loading={addAtEnd.isPending}
                  onClick={() =>
                    addAtEnd.mutate(
                      { afterSceneId: order.at(-1) ?? null },
                      {
                        onSuccess: (updated) => {
                          const added = updated.scenes.find(({ id }) => !order.includes(id));
                          if (added) onSelectScene(added.id);
                        },
                      },
                    )
                  }
                >
                  <Plus className="size-4" aria-hidden="true" />
                  {t('addScene')}
                </Button>
              ) : null}
            </div>
            {addAtEnd.isError ? (
              <Alert tone="danger">
                {addAtEnd.error instanceof ApiError ? addAtEnd.error.message : t('addFailed')}
              </Alert>
            ) : null}
          </Card>

          <div className="min-w-0 lg:col-start-1 lg:row-start-2">
            {reel.scenes.map((scene, index) => {
              const before = cutClip(index - 1);
              const after = cutClip(index);
              const hasPortraits = scene.characterIds.every((id) => portraits.get(id)?.current);
              return (
                <div
                  key={scene.id}
                  id={`reel-scene-${scene.id}`}
                  hidden={scene.id !== activeId}
                  tabIndex={-1}
                  className="scroll-mt-[var(--reel-toolbar-bottom,144px)]"
                >
                  <SceneCard
                    reelId={reel.id}
                    scene={scene}
                    previousScene={reel.scenes[index - 1]}
                    index={index}
                    order={order}
                    cast={reel.cast}
                    keyframe={keyframes.get(scene.id)}
                    clip={clips.get(scene.id)}
                    active={scene.id === activeId}
                    canDraw={canDraw && hasPortraits}
                    pictureBlockReason={
                      !canDraw
                        ? t('pictureUnavailable')
                        : !hasPortraits
                          ? t('pictureNeedsCast')
                          : undefined
                    }
                    canRender={reel.visuals.videoAvailable}
                    onNavigate={onSelectScene}
                    onPreviewCut={
                      before && after ? () => setTransition([before, after]) : undefined
                    }
                  />
                </div>
              );
            })}
          </div>

          {reel.cast.length > 0 ? (
            <Card className="flex flex-col gap-3 rounded-xl lg:col-start-2 lg:row-start-1">
              <h3 className="text-heading">{t('cast')}</h3>
              <p className="text-caption text-ink-secondary">{t('castNote')}</p>
              {reel.cast.map((character) => (
                <CastCard
                  key={character.id}
                  reelId={reel.id}
                  character={character}
                  portrait={portraits.get(character.id)}
                  canDraw={canDraw}
                />
              ))}
            </Card>
          ) : null}
          <aside className="flex min-w-0 flex-col gap-5 lg:col-start-2 lg:row-start-2">
            <ReelCreditsCard reel={reel} />
            <Card className="flex flex-col gap-3">
              <h3 className="text-heading">{project('otherIdeas')}</h3>
              <IdeasSection reel={reel} compact />
            </Card>
          </aside>
        </div>
      ) : null}
      {transition ? (
        <TransitionPreview clips={transition} onClose={() => setTransition(null)} />
      ) : null}
    </div>
  );
}
