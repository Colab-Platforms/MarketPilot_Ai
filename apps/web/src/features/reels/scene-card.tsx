'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  ArrowDown,
  ArrowUp,
  EllipsisVertical,
  Package,
  Pencil,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  MIN_SCENES,
  type ReelCharacter,
  type ReelScene,
  type ReelVisual,
} from '@marketpilot/contracts';
import {
  Alert,
  Badge,
  Button,
  Card,
  ConfirmDialog,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { RewriteDialog } from './rewrite-dialog';
import { SceneForm } from './scene-form';
import {
  useAddScene,
  useDeleteScene,
  useRedrawKeyframe,
  useRerenderClip,
  useReorderScenes,
  useRewriteScene,
  useSelectTake,
  useUpdateScene,
} from './reel-api';
import { VisualFrame } from './visual-frame';

interface SceneCardProps {
  reelId: string;
  scene: ReelScene;
  previousScene?: ReelScene;
  index: number;
  order: string[];
  cast: ReelCharacter[];
  keyframe: ReelVisual | undefined;
  clip: ReelVisual | undefined;
  // False until everyone in this scene has a portrait, or when pictures are not set up.
  canDraw: boolean;
  // False when video is not set up or the reel is busy; an outdated keyframe also blocks it.
  canRender: boolean;
}

const errorText = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;

const wordCount = (text: string | null) => text?.match(/\S+/gu)?.length ?? 0;

export function SceneCard({
  reelId,
  scene,
  previousScene,
  index,
  order,
  cast,
  keyframe,
  clip,
  canDraw,
  canRender,
}: SceneCardProps) {
  const t = useTranslations('reels');
  const [editing, setEditing] = useState(false);
  const [rewriteOpen, setRewriteOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const update = useUpdateScene(reelId);
  const rewrite = useRewriteScene(reelId);
  const remove = useDeleteScene(reelId);
  const add = useAddScene(reelId);
  const reorder = useReorderScenes(reelId);

  const number = index + 1;
  const people = cast.filter((c) => scene.characterIds.includes(c.id));
  const spokenWords = wordCount(scene.voiceover);
  const spokenWordBudget = Math.floor((scene.durationSeconds - 0.5) * 2.5);
  const warnings = [
    spokenWords > spokenWordBudget &&
      `The spoken line has ${spokenWords} words. Aim for ${spokenWordBudget} or fewer so it fits this scene.`,
    wordCount(scene.onScreenText) > 6 && 'Aim for six words or fewer in the on-screen text.',
    scene.generateClipAudio && spokenWords > 0 && people.length === 0 &&
      'Add the speaking actor to this scene or use a separate voiceover.',
    previousScene?.shot === scene.shot && previousScene.camera === scene.camera &&
      'This scene repeats the previous shot and camera move. Check that the cut is intentional.',
    scene.continuesPrevious && previousScene &&
      (previousScene.characterIds.length !== scene.characterIds.length ||
        scene.characterIds.some((id) => !previousScene.characterIds.includes(id))) &&
      'The cast changes across this connected cut. Check that the intended visual detail carries over.',
  ].filter((warning): warning is string => typeof warning === 'string');
  const requirements = scene.shotRequirements;
  const shotNotes = [
    ['Opening', scene.openingState],
    ['From previous scene', scene.continuesPrevious ? previousScene?.endingState : null],
    ['Ending', scene.endingState],
    ['Motion', requirements?.motion],
    ['Dialogue timing', requirements?.dialogueTiming],
    ['Continuity', requirements?.continuity],
  ].filter(([, value]) => Boolean(value));
  const redrawKeyframe = useRedrawKeyframe(reelId);
  const rerenderClip = useRerenderClip(reelId);
  const select = useSelectTake(reelId);
  const moveError =
    reorder.error ??
    remove.error ??
    add.error ??
    redrawKeyframe.error ??
    rerenderClip.error ??
    select.error;

  function move(step: -1 | 1) {
    const next = [...order];
    const target = index + step;
    [next[index], next[target]] = [next[target]!, next[index]!];
    reorder.mutate({ sceneIds: next });
  }

  if (editing) {
    return (
      <Card className="flex flex-col gap-4">
        <h3 className="text-label text-ink">{t('scene.title', { number })}</h3>
        <SceneForm
          scene={scene}
          previousScene={previousScene}
          cast={cast}
          saving={update.isPending}
          error={
            update.isError
              ? errorText(update.error, t('scene.saveFailed'))
              : null
          }
          onSave={(changes) =>
            update.mutate({ sceneId: scene.id, changes }, { onSuccess: () => setEditing(false) })
          }
          onCancel={() => setEditing(false)}
        />
      </Card>
    );
  }

  return (
    <Card className="flex gap-4">
      <div className="flex shrink-0 flex-col gap-3 md:flex-row">
        <div className="w-thumb md:w-tile">
          <VisualFrame
            visual={keyframe}
            shape="story"
            alt={t('scene.keyframeAlt', { number, action: scene.action })}
            onRedraw={
              canDraw
                ? () =>
                    redrawKeyframe.mutate({
                      sceneId: scene.id,
                      idempotencyKey: crypto.randomUUID(),
                    })
                : null
            }
            redrawing={redrawKeyframe.isPending}
            onSelect={(takeId) => select.mutate(takeId)}
          />
        </div>
        {keyframe?.current ? (
          <div className="w-thumb md:w-tile">
            <VisualFrame
              visual={clip}
              shape="story"
              media="video"
<<<<<<< Updated upstream
              alt={t('scene.clipAlt', { number, action: scene.action })}
=======
              playbackSeconds={scene.durationSeconds}
              alt={`Clip for scene ${number}: ${scene.action}`}
>>>>>>> Stashed changes
              onRedraw={
                canRender && !keyframe.outdated
                  ? () =>
                      rerenderClip.mutate({
                        sceneId: scene.id,
                        idempotencyKey: crypto.randomUUID(),
                      })
                  : null
              }
              redrawing={rerenderClip.isPending}
              selecting={select.isPending}
              onSelect={(takeId) => select.mutate(takeId)}
            />
          </div>
        ) : null}
      </div>
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex items-start justify-between gap-2">
          <div className="flex min-w-0 flex-col gap-1">
            <h3 className="text-label text-ink">{t('scene.title', { number })}</h3>
            <span className="text-caption text-ink-secondary">
              {t('scene.meta', {
                seconds: scene.durationSeconds,
                shot: t(`shots.${scene.shot}`),
                camera: t(`cameras.${scene.camera}`),
              })}
            </span>
          </div>
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <Button
                variant="ghost"
                size="sm"
                aria-label={t('scene.actions', { number })}
                className="w-control-sm px-0"
              >
                <EllipsisVertical className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="end" className="w-menu">
              <DropdownMenuItem onSelect={() => setEditing(true)}>
                <Pencil className="size-4" strokeWidth={1.5} aria-hidden="true" />
                {t('scene.edit')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => setRewriteOpen(true)}>
                <Sparkles className="size-4" strokeWidth={1.5} aria-hidden="true" />
                {t('scene.rewrite')}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem disabled={index === 0} onSelect={() => move(-1)}>
                <ArrowUp className="size-4" strokeWidth={1.5} aria-hidden="true" />
                {t('scene.up')}
              </DropdownMenuItem>
              <DropdownMenuItem disabled={index === order.length - 1} onSelect={() => move(1)}>
                <ArrowDown className="size-4" strokeWidth={1.5} aria-hidden="true" />
                {t('scene.down')}
              </DropdownMenuItem>
              <DropdownMenuItem onSelect={() => add.mutate({ afterSceneId: scene.id })}>
                <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
                {t('scene.addAfter')}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
              <DropdownMenuItem
                tone="danger"
                disabled={order.length <= MIN_SCENES}
                onSelect={() => setDeleteOpen(true)}
              >
                <Trash2 className="size-4" strokeWidth={1.5} aria-hidden="true" />
                {t('scene.delete')}
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>

        <p className="text-body text-ink">{scene.action}</p>
        <p className="text-caption text-ink-secondary">{scene.setting}</p>

        <div className="flex flex-wrap gap-2">
          {people.map((c) => (
            <Badge key={c.id}>{c.name}</Badge>
          ))}
          {scene.showsProduct ? (
            <Badge tone="accent">
              <Package className="size-3" strokeWidth={1.5} aria-hidden="true" />
              {t('scene.product')}
            </Badge>
          ) : null}
        </div>

        {scene.onScreenText || scene.voiceover || shotNotes.length > 0 ? (
          <dl className="flex flex-col gap-1 rounded-md bg-subtle px-3 py-2">
            {shotNotes.map(([label, value]) => (
              <div key={label} className="flex gap-2 text-caption">
                <dt className="text-ink-tertiary">{label}</dt>
                <dd className="text-ink">{value}</dd>
              </div>
            ))}
            {scene.onScreenText ? (
              <div className="flex gap-2 text-caption">
                <dt className="text-ink-tertiary">{t('scene.text')}</dt>
                <dd className="text-ink">{scene.onScreenText}</dd>
              </div>
            ) : null}
            {scene.voiceover ? (
              <div className="flex gap-2 text-caption">
<<<<<<< Updated upstream
                <dt className="text-ink-tertiary">{t('scene.voice')}</dt>
=======
                <dt className="text-ink-tertiary">
                  {scene.generateClipAudio ? 'Actor dialogue' : 'Voiceover'}
                </dt>
>>>>>>> Stashed changes
                <dd className="text-ink">{scene.voiceover}</dd>
              </div>
            ) : null}
          </dl>
        ) : null}

        {warnings.length ? (
          <Alert tone="warning">
            <ul className="list-disc pl-4">
              {warnings.map((warning) => <li key={warning}>{warning}</li>)}
            </ul>
          </Alert>
        ) : null}

        {moveError ? (
          <Alert tone="danger">
            {errorText(moveError, t('scene.changeFailed'))}
          </Alert>
        ) : null}

        <RewriteDialog
          key={rewriteOpen ? 'open' : 'closed'}
          open={rewriteOpen}
          onOpenChange={setRewriteOpen}
          sceneNumber={number}
          rewriting={rewrite.isPending}
          error={
            rewrite.isError
              ? errorText(rewrite.error, t('scene.rewriteFailed'))
              : null
          }
          onSubmit={(instruction) =>
            rewrite.mutate(
              { sceneId: scene.id, instruction, idempotencyKey: crypto.randomUUID() },
              { onSuccess: () => setRewriteOpen(false) },
            )
          }
        />
        <ConfirmDialog
          open={deleteOpen}
          onOpenChange={setDeleteOpen}
          title={t('scene.deleteTitle', { number })}
          description={t('scene.deleteBody')}
          confirmLabel={t('scene.deleteLabel')}
          tone="danger"
          onConfirm={() => remove.mutate(scene.id)}
        />
      </div>
    </Card>
  );
}
