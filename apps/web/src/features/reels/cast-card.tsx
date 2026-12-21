'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import Image from 'next/image';
import { UserRound } from 'lucide-react';
import {
  CHARACTER_AGE_MAX_CHARS,
  CHARACTER_LOOK_MAX_CHARS,
  CHARACTER_NAME_MAX_CHARS,
  CHARACTER_WARDROBE_MAX_CHARS,
  type ReelCharacter,
  type ReelVisual,
} from '@marketpilot/contracts';
import { Alert, Button, Card, Field, Input, Textarea } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { useRedrawPortrait, useSelectTake, useUpdateCharacter } from './reel-api';
import { VisualFrame } from './visual-frame';

interface CastCardProps {
  reelId: string;
  character: ReelCharacter;
  portrait: ReelVisual | undefined;
  canDraw: boolean;
}

export function CastCard({ reelId, character, portrait, canDraw }: CastCardProps) {
  const t = useTranslations('reels.cast');
  const redraw = useRedrawPortrait(reelId);
  const select = useSelectTake(reelId);
  const [editing, setEditing] = useState(false);
  const [name, setName] = useState(character.name);
  const [ageRange, setAgeRange] = useState(character.ageRange);
  const [look, setLook] = useState(character.look);
  const [wardrobe, setWardrobe] = useState(character.wardrobe);
  const update = useUpdateCharacter(reelId);
  const incomplete = !name.trim() || !ageRange.trim() || !look.trim() || !wardrobe.trim();

  function startEditing() {
    setName(character.name);
    setAgeRange(character.ageRange);
    setLook(character.look);
    setWardrobe(character.wardrobe);
    setEditing(true);
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (incomplete) return;
    update.mutate(
      {
        characterId: character.id,
        changes: {
          name: name.trim(),
          ageRange: ageRange.trim(),
          look: look.trim(),
          wardrobe: wardrobe.trim(),
        },
      },
      { onSuccess: () => setEditing(false) },
    );
  }

  if (editing) {
    return (
      <Card className="flex flex-col gap-4">
        <form onSubmit={submit} noValidate className="flex flex-col gap-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <Field label={t('name')}>
              <Input
                value={name}
                maxLength={CHARACTER_NAME_MAX_CHARS}
                onChange={(e) => setName(e.target.value)}
              />
            </Field>
            <Field label={t('age')}>
              <Input
                value={ageRange}
                maxLength={CHARACTER_AGE_MAX_CHARS}
                onChange={(e) => setAgeRange(e.target.value)}
              />
            </Field>
          </div>
          <Field label={t('look')} helper={t('lookHelper')}>
            <Textarea
              value={look}
              maxLength={CHARACTER_LOOK_MAX_CHARS}
              rows={3}
              onChange={(e) => setLook(e.target.value)}
            />
          </Field>
          <Field label={t('wardrobe')}>
            <Textarea
              value={wardrobe}
              maxLength={CHARACTER_WARDROBE_MAX_CHARS}
              rows={2}
              onChange={(e) => setWardrobe(e.target.value)}
            />
          </Field>
          {update.isError ? (
            <Alert tone="danger">
              {update.error instanceof ApiError ? update.error.message : t('saveFailed')}
            </Alert>
          ) : null}
          <div className="flex gap-2">
            <Button type="submit" loading={update.isPending} disabled={incomplete}>
              {t('save')}
            </Button>
            <Button variant="ghost" onClick={() => setEditing(false)} disabled={update.isPending}>
              {t('cancel')}
            </Button>
          </div>
        </form>
      </Card>
    );
  }

  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3 first-of-type:border-t-0">
      <div className="flex items-center gap-3">
        <div className="relative flex h-[60px] w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-dashed border-line bg-subtle">
          {portrait?.current ? (
            <Image src={portrait.current.url} alt="" fill unoptimized className="object-cover" />
          ) : (
            <UserRound className="size-4 text-ink-secondary" aria-hidden="true" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h4 className="text-label text-ink">{character.name}</h4>
          <p className="text-caption text-ink-secondary">
            {character.ageRange} · {t(portrait?.current ? 'drawn' : 'notDrawn')}
          </p>
        </div>
        <Button
          variant="ghost"
          size="sm"
          aria-label={t('edit', { name: character.name })}
          onClick={startEditing}
        >
          {t('editLabel')}
        </Button>
      </div>
      <details>
        <summary className="cursor-pointer text-caption text-ink-secondary">
          {t('portraitOptions')}
        </summary>
        <div className="mt-2 flex gap-3">
          <div className="w-20 shrink-0">
            <VisualFrame
              visual={portrait}
              shape="portrait"
              alt={t('portrait', { name: character.name })}
              onRedraw={
                canDraw
                  ? () =>
                      redraw.mutate({
                        characterId: character.id,
                        idempotencyKey: crypto.randomUUID(),
                      })
                  : null
              }
              redrawing={redraw.isPending}
              onSelect={(takeId) => select.mutate(takeId)}
            />
          </div>
          <div className="flex min-w-0 flex-1 flex-col gap-2">
            <p className="text-caption text-ink">{character.look}</p>
            <p className="text-caption text-ink-secondary">
              {t('wears', { wardrobe: character.wardrobe })}
            </p>
            {redraw.isError || select.isError ? (
              <Alert tone="danger">{errorMessage(redraw.error ?? select.error, t('failed'))}</Alert>
            ) : null}
          </div>
        </div>
      </details>
    </div>
  );
}

const errorMessage = (error: unknown, fallback: string) =>
  error instanceof ApiError ? error.message : fallback;
