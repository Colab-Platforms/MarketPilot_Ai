'use client';

import { useState } from 'react';
import { Clock, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { MAX_SCENES, type ReelProject } from '@marketpilot/contracts';
import { Alert, Badge, Button, Skeleton } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { CastCard } from './cast-card';
import { FinalReelCard } from './final-reel-card';
import { PicturesBar } from './pictures-bar';
import { SceneCard } from './scene-card';
import { TransitionPreview, type TransitionClip } from './transition-preview';
import { useAddScene } from './reel-api';

function StoryboardSkeleton() {
  const t = useTranslations('reels.storyboard');
  return (
    <div className="flex flex-col gap-3" role="status" aria-live="polite">
      <span className="text-body text-ink-secondary">
        {t('writing')}
      </span>
      <Skeleton className="h-tile w-full" />
      <Skeleton className="h-tile w-full" />
    </div>
  );
}

export function StoryboardSection({ reel }: { reel: ReelProject }) {
<<<<<<< Updated upstream
  const t = useTranslations('reels.storyboard');
=======
  const [transition, setTransition] = useState<readonly [TransitionClip, TransitionClip] | null>(
    null,
  );
>>>>>>> Stashed changes
  const addAtEnd = useAddScene(reel.id);
  const total = reel.scenes.reduce((sum, s) => sum + s.durationSeconds, 0);
  const order = reel.scenes.map((s) => s.id);
  const offBy = total - reel.lengthSeconds;
  const editable = reel.status === 'storyboard_ready';
  const portraits = new Map(reel.visuals.portraits.map((p) => [p.subject, p]));
  const keyframes = new Map(reel.visuals.keyframes.map((k) => [k.subject, k]));
  const clips = new Map(reel.visuals.clips.map((c) => [c.subject, c]));
  const canDraw = editable && reel.visuals.available;
  // A scene's keyframe follows its people's portraits, so each of them needs one first.
  const hasPortraits = (characterIds: string[]) =>
    characterIds.every((id) => portraits.get(id)?.current);
  const transitionClips = reel.scenes.map((scene, index): TransitionClip | null => {
    const visual = clips.get(scene.id);
    const take = visual?.review ?? (visual?.outdated ? null : visual?.current);
    return take
      ? { url: take.url, durationSeconds: scene.durationSeconds, number: index + 1 }
      : null;
  });

  if (reel.status === 'storyboarding' && reel.scenes.length === 0) return <StoryboardSkeleton />;

  return (
    <div className="flex flex-col gap-6">
      {reel.status === 'storyboarding' ? (
        <Alert tone="info">
          {t('rewriting')}
        </Alert>
      ) : null}

      {editable ? <PicturesBar reel={reel} /> : null}
      {editable && (reel.render || reel.visuals.clips.some((c) => c.current)) ? (
        <FinalReelCard reel={reel} />
      ) : null}

      {reel.cast.length > 0 ? (
        <section aria-labelledby="cast" className="flex flex-col gap-3">
          <h3 id="cast" className="text-label text-ink">
            {t('cast')}
          </h3>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
            {reel.cast.map((c) => (
              <CastCard
                key={c.id}
                reelId={reel.id}
                character={c}
                portrait={portraits.get(c.id)}
                canDraw={canDraw}
              />
            ))}
          </div>
        </section>
      ) : null}

      <section aria-labelledby="scenes" className="flex flex-col gap-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 id="scenes" className="text-label text-ink">
            {t('scenes')}
          </h3>
          <Badge tone={offBy === 0 ? 'neutral' : 'warning'}>
            <Clock className="size-3" strokeWidth={1.5} aria-hidden="true" />
            {t('total', { total, length: reel.lengthSeconds })}
          </Badge>
        </div>
        {offBy !== 0 ? (
          <p className="text-caption text-ink-secondary">
            {offBy > 0 ? t('tooLong', { count: offBy }) : t('tooShort', { count: -offBy })}{' '}
            {t('makeAdd', { length: reel.lengthSeconds })}
          </p>
        ) : null}

        {editable ? (
          <ol className="flex flex-col gap-3">
            {reel.scenes.map((scene, index) => (
              <li key={scene.id}>
                <SceneCard
                  reelId={reel.id}
                  scene={scene}
                  previousScene={reel.scenes[index - 1]}
                  index={index}
                  order={order}
                  cast={reel.cast}
                  keyframe={keyframes.get(scene.id)}
                  clip={clips.get(scene.id)}
                  canDraw={canDraw && hasPortraits(scene.characterIds)}
                  canRender={editable && reel.visuals.videoAvailable}
                />
                {transitionClips[index - 1] && transitionClips[index] ? (
                  <Button
                    variant="ghost"
                    size="sm"
                    className="mt-1"
                    onClick={() => {
                      const before = transitionClips[index - 1];
                      const after = transitionClips[index];
                      if (before && after) setTransition([before, after]);
                    }}
                  >
                    Preview cut from scene {index}
                  </Button>
                ) : null}
              </li>
            ))}
          </ol>
        ) : (
          <Skeleton className="h-tile w-full" />
        )}

        {editable && reel.scenes.length < MAX_SCENES ? (
          <Button
            variant="secondary"
            className="self-start"
            loading={addAtEnd.isPending}
            onClick={() => addAtEnd.mutate({ afterSceneId: order.at(-1) ?? null })}
          >
            <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {t('addEnd')}
          </Button>
        ) : null}
        {addAtEnd.isError ? (
          <Alert tone="danger">
            {addAtEnd.error instanceof ApiError
              ? addAtEnd.error.message
              : t('addFailed')}
          </Alert>
        ) : null}
      </section>
      {transition ? (
        <TransitionPreview clips={transition} onClose={() => setTransition(null)} />
      ) : null}
    </div>
  );
}
