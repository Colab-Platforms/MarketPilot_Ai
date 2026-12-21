'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import {
  ArrowDown,
  ArrowUp,
  ChevronLeft,
  ChevronRight,
  EllipsisVertical,
  Lock,
  Plus,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {
  MAX_SCENES,
  MIN_SCENES,
  type ReelCharacter,
  type ReelScene,
  type ReelVisual,
} from '@marketpilot/contracts';
import {
  Alert,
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
import { REEL_CLIP_CREDITS, REEL_PICTURE_CREDITS } from './reel-credit-rates';

interface SceneCardProps {
  reelId: string;
  scene: ReelScene;
  previousScene?: ReelScene;
  index: number;
  order: string[];
  cast: ReelCharacter[];
  keyframe?: ReelVisual;
  clip?: ReelVisual;
  active: boolean;
  canDraw: boolean;
  pictureBlockReason?: string;
  canRender: boolean;
  onNavigate: (sceneId: string) => void;
  onPreviewCut?: () => void;
}

const errorText = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;

export function SceneCard({
  reelId,
  scene,
  previousScene,
  index,
  order,
  cast,
  keyframe,
  clip,
  active,
  canDraw,
  pictureBlockReason,
  canRender,
  onNavigate,
  onPreviewCut,
}: SceneCardProps) {
  const t = useTranslations('reels.scene');
  const credits = useTranslations('reels.credits');
  const [media, setMedia] = useState<'image' | 'video' | null>(null);
  const [formRevision, setFormRevision] = useState(0);
  const [rewriteOpen, setRewriteOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const update = useUpdateScene(reelId);
  const rewrite = useRewriteScene(reelId);
  const remove = useDeleteScene(reelId);
  const add = useAddScene(reelId);
  const reorder = useReorderScenes(reelId);
  const redrawKeyframe = useRedrawKeyframe(reelId);
  const rerenderClip = useRerenderClip(reelId);
  const select = useSelectTake(reelId);

  const number = index + 1;
  const nextId = order[index + 1];
  const previousId = order[index - 1];
  const clipUnlocked = Boolean(keyframe?.current || clip?.current || clip?.review);
  const showClip =
    clipUnlocked &&
    (media === 'video' || (media === null && Boolean(clip?.review || clip?.current)));
  const savedSceneKey = JSON.stringify({ ...scene, position: undefined });
  const changeError =
    reorder.error ??
    remove.error ??
    add.error ??
    redrawKeyframe.error ??
    rerenderClip.error ??
    select.error;
  const changingScene =
    update.isPending || rewrite.isPending || reorder.isPending || add.isPending || remove.isPending;
  const clipHasDialogue = scene.generateClipAudio && Boolean(scene.voiceover?.trim());
  const warnings = [
    clipHasDialogue &&
      !cast.some(({ id }) => scene.characterIds.includes(id)) &&
      t('missingSpeaker'),
    previousScene?.shot === scene.shot &&
      previousScene.camera === scene.camera &&
      t('repeatedShot'),
    scene.continuesPrevious &&
      previousScene &&
      (previousScene.characterIds.length !== scene.characterIds.length ||
        scene.characterIds.some((id) => !previousScene.characterIds.includes(id))) &&
      t('castChanged'),
  ].filter((warning): warning is string => typeof warning === 'string');

  function move(step: -1 | 1) {
    const ordered = [...order];
    const target = index + step;
    [ordered[index], ordered[target]] = [ordered[target]!, ordered[index]!];
    reorder.mutate({ sceneIds: ordered });
  }

  function addAfter() {
    add.mutate(
      { afterSceneId: scene.id },
      {
        onSuccess: (reel) => {
          const added = reel.scenes.find(({ id }) => !order.includes(id));
          if (added) onNavigate(added.id);
        },
      },
    );
  }

  function navigateFromFooter(sceneId: string) {
    onNavigate(sceneId);
    requestAnimationFrame(() => {
      const editor = document.getElementById(`reel-scene-${sceneId}`);
      editor?.focus({ preventScroll: true });
      editor?.scrollIntoView({ block: 'start' });
    });
  }

  return (
    <Card className="flex min-w-0 flex-col gap-4 rounded-xl">
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-label={t('previous')}
          disabled={!previousId}
          onClick={() => previousId && onNavigate(previousId)}
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
        </Button>
        <Button
          type="button"
          variant="secondary"
          size="sm"
          aria-label={t('next')}
          disabled={!nextId}
          onClick={() => nextId && onNavigate(nextId)}
        >
          <ChevronRight className="size-4" aria-hidden="true" />
        </Button>
        <h3 className="mr-auto text-[20px] font-bold leading-tight text-ink">
          {t('position', { number, total: order.length })}
        </h3>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          disabled={changingScene}
          onClick={() => setRewriteOpen(true)}
        >
          <Sparkles className="size-4" aria-hidden="true" />
          {t('rewrite')}
        </Button>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              disabled={changingScene}
              aria-label={t('actions', { number })}
            >
              <EllipsisVertical className="size-4" aria-hidden="true" />
            </Button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-menu">
            <DropdownMenuItem disabled={!previousId} onSelect={() => move(-1)}>
              <ArrowUp className="size-4" aria-hidden="true" />
              {t('up')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={!nextId} onSelect={() => move(1)}>
              <ArrowDown className="size-4" aria-hidden="true" />
              {t('down')}
            </DropdownMenuItem>
            <DropdownMenuItem disabled={order.length >= MAX_SCENES} onSelect={addAfter}>
              <Plus className="size-4" aria-hidden="true" />
              {t('addAfter')}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem
              tone="danger"
              disabled={order.length <= MIN_SCENES}
              onSelect={() => setDeleteOpen(true)}
            >
              <Trash2 className="size-4" aria-hidden="true" />
              {t('delete')}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      </div>

      <div className="grid min-w-0 gap-4 sm:grid-cols-[minmax(9rem,11rem)_minmax(0,1fr)] xl:grid-cols-[minmax(11rem,24%)_minmax(0,1fr)] xl:gap-6">
        <div className="rounded-xl bg-canvas p-4">
          <div className="flex flex-col gap-2 xl:sticky xl:top-[var(--reel-toolbar-bottom,144px)] xl:max-h-[calc(100dvh_-_var(--reel-toolbar-bottom,144px)_-_24px)] xl:overflow-auto">
            <div className="grid grid-cols-2 gap-1 rounded-lg bg-subtle p-1">
              <Button
                type="button"
                variant={showClip ? 'ghost' : 'secondary'}
                className="h-control-lg rounded-lg"
                aria-pressed={!showClip}
                onClick={() => setMedia('image')}
              >
                {t('picture')}
              </Button>
              <Button
                type="button"
                variant={showClip ? 'secondary' : 'ghost'}
                className="h-control-lg rounded-lg"
                aria-pressed={showClip}
                disabled={!clipUnlocked}
                onClick={() => setMedia('video')}
              >
                {!clipUnlocked ? <Lock className="size-3" aria-hidden="true" /> : null}
                {t('clip')}
              </Button>
            </div>
            {active ? (
              <VisualFrame
                key={showClip ? 'video' : 'image'}
                visual={showClip ? clip : keyframe}
                emptyText={showClip ? undefined : (scene.onScreenText ?? undefined)}
                sceneAction={{
                  creditLabel: credits('count', {
                    count: showClip ? REEL_CLIP_CREDITS : REEL_PICTURE_CREDITS,
                  }),
                  blockedReason: changingScene
                    ? undefined
                    : showClip
                      ? !canRender
                        ? t('clipUnavailable')
                        : !keyframe?.current || keyframe.outdated
                          ? t('clipNeedsPicture')
                          : undefined
                      : pictureBlockReason,
                }}
                shape="story"
                media={showClip ? 'video' : 'image'}
                playbackSeconds={showClip ? scene.durationSeconds : undefined}
                alt={t(showClip ? 'clipAlt' : 'keyframeAlt', { number, action: scene.action })}
                onRedraw={
                  showClip
                    ? canRender && keyframe?.current && !keyframe.outdated && !changingScene
                      ? () =>
                          rerenderClip.mutate({
                            sceneId: scene.id,
                            idempotencyKey: crypto.randomUUID(),
                          })
                      : null
                    : canDraw && !changingScene
                      ? () =>
                          redrawKeyframe.mutate({
                            sceneId: scene.id,
                            idempotencyKey: crypto.randomUUID(),
                          })
                      : null
                }
                redrawing={showClip ? rerenderClip.isPending : redrawKeyframe.isPending}
                selecting={select.isPending}
                onSelect={(takeId) => select.mutate(takeId)}
              />
            ) : null}
            {onPreviewCut ? (
              <Button type="button" variant="secondary" size="sm" onClick={onPreviewCut}>
                {t('previewCut', { number: index })}
              </Button>
            ) : null}
          </div>
        </div>
        <div className="flex min-w-0 flex-col gap-3">
          <SceneForm
            key={`${formRevision}:${savedSceneKey}`}
            scene={scene}
            previousScene={previousScene}
            cast={cast}
            saving={update.isPending}
            error={update.isError ? errorText(update.error, t('saveFailed')) : null}
            onSave={(changes) => update.mutate({ sceneId: scene.id, changes })}
            onCancel={() => setFormRevision((value) => value + 1)}
          />
          {warnings.length ? (
            <Alert tone="warning">
              <ul className="list-disc pl-4">
                {warnings.map((warning) => (
                  <li key={warning}>{warning}</li>
                ))}
              </ul>
            </Alert>
          ) : null}
        </div>
      </div>

      <nav
        aria-label={t('navigation')}
        className="grid grid-cols-[1fr_auto_1fr] items-center gap-2 border-t border-line pt-4"
      >
        <div>
          {previousId ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => navigateFromFooter(previousId)}
            >
              <ChevronLeft className="size-4" aria-hidden="true" />
              {t('title', { number: number - 1 })}
            </Button>
          ) : null}
        </div>
        <span className="text-caption text-ink-secondary">
          {t('position', { number, total: order.length })}
        </span>
        <div className="justify-self-end">
          {nextId ? (
            <Button
              type="button"
              size="sm"
              variant="secondary"
              onClick={() => navigateFromFooter(nextId)}
            >
              {t('title', { number: number + 1 })}
              <ChevronRight className="size-4" aria-hidden="true" />
            </Button>
          ) : null}
        </div>
      </nav>

      {changeError ? (
        <Alert tone="danger">{errorText(changeError, t('changeFailed'))}</Alert>
      ) : null}
      <RewriteDialog
        key={rewriteOpen ? 'open' : 'closed'}
        open={rewriteOpen}
        onOpenChange={setRewriteOpen}
        sceneNumber={number}
        rewriting={rewrite.isPending}
        error={rewrite.isError ? errorText(rewrite.error, t('rewriteFailed')) : null}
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
        title={t('deleteTitle', { number })}
        description={t('deleteBody')}
        confirmLabel={t('deleteLabel')}
        tone="danger"
        onConfirm={() =>
          remove.mutate(scene.id, {
            onSuccess: () => onNavigate(nextId ?? previousId ?? ''),
          })
        }
      />
    </Card>
  );
}
