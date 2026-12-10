'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { POST_CAPTION_MAX_CHARS, POST_HASHTAGS_MAX, SUGGESTED_TIMES, type PostPlatform } from '@marketpilot/contracts';
import { Alert, Button, Checkbox, Field, FieldGroup, Input, PanelDialog, Textarea } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { usePostCommand } from './calendar-api';
import { ChosenMedia } from './chosen-media';
import { CaptionHelper } from './caption-helper';
import { buildCommand, initialValues, type ComposerSeed, type ComposerValues } from './composer-form';
import { useDayFormat } from './dates';
import { MediaPicker } from './media-picker';
import { usePostText } from './post-text';

const PLATFORMS: PostPlatform[] = ['instagram', 'facebook'];

export function ComposerDialog({ seed, today, onClose }: { seed: ComposerSeed; today: string; onClose: () => void }) {
  const t = useTranslations('calendar.composer');
  const text = usePostText();
  const { timeLabel } = useDayFormat();
  const [values, setValues] = useState<ComposerValues>(() => initialValues(seed));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [idempotencyKey] = useState(() => crypto.randomUUID());
  const [choosing, setChoosing] = useState(false);
  const command = usePostCommand();
  const startedWithFiles = Boolean(seed.post) || Boolean(seed.assetId);
  const set = (patch: Partial<ComposerValues>) => setValues((current) => ({ ...current, ...patch }));
  const serverFields = command.error instanceof ApiError ? command.error.fields : {};
  const error = (name: string) => errors[name] ?? serverFields[name];

  const submit = () => {
    const built = buildCommand(values, seed.post, idempotencyKey, t('dayRequired'));
    if ('errors' in built) return setErrors(built.errors);
    setErrors({});
    command.mutate(built.command, { onSuccess: onClose });
  };

  return (
    <PanelDialog
      title={seed.post ? t('editTitle') : t('newTitle')}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          {Object.keys(errors).length ? <p role="alert" className="text-caption text-danger">{t('checkFields')}</p> : null}
          <Button variant="ghost" onClick={onClose}>
            {t('cancel')}
          </Button>
          <Button loading={command.isPending} onClick={submit}>
            {values.day ? t('saveToCalendar') : t('saveWithoutDate')}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 p-4 md:p-6">
        {command.isError ? <Alert tone="danger">{command.error.message}</Alert> : null}
        <FieldGroup legend={t('whatToPost')} error={error('assetIds')}>
          {startedWithFiles && !choosing && values.assetIds.length > 0 ? (
            <ChosenMedia assetIds={values.assetIds} knownMedia={seed.post?.media ?? []} onChange={() => setChoosing(true)} />
          ) : (
            <MediaPicker value={values.assetIds} onChange={(assetIds) => set({ assetIds })} />
          )}
        </FieldGroup>
        <FieldGroup legend={t('postOn')} error={error('platforms')}>
          <div className="flex flex-wrap gap-4">
            {PLATFORMS.map((platform) => (
              <label key={platform} className="flex min-h-touch items-center gap-2 text-body">
                <Checkbox
                  checked={values.platforms.includes(platform)}
                  onChange={(event) =>
                    set({ platforms: event.target.checked ? [...values.platforms, platform] : values.platforms.filter((p) => p !== platform) })
                  }
                />
                {text.platform(platform)}
              </label>
            ))}
          </div>
        </FieldGroup>
        <CaptionHelper
          // Suggestions written for other files must not stay on offer.
          key={values.assetIds.join()}
          assetIds={values.assetIds}
          platforms={values.platforms}
          onPick={(caption, hashtags) => set({ caption, hashtags: hashtags.map((tag) => `#${tag}`).join(' ') })}
        />
        <Field label={t('caption')} error={error('caption')} helper={`${values.caption.length} / ${POST_CAPTION_MAX_CHARS}`}>
          <Textarea rows={5} value={values.caption} onChange={(event) => set({ caption: event.target.value })} />
        </Field>
        <Field label={t('hashtags')} optional error={error('hashtags')} helper={t('hashtagsHelper', { max: POST_HASHTAGS_MAX })}>
          <Input value={values.hashtags} onChange={(event) => set({ hashtags: event.target.value })} />
        </Field>
        <Field label={t('link')} optional error={error('linkUrl')} helper={t('linkHelper')}>
          <Input type="url" value={values.linkUrl} onChange={(event) => set({ linkUrl: event.target.value })} />
        </Field>
        <Field label={t('firstComment')} optional error={error('firstComment')}>
          <Textarea rows={2} value={values.firstComment} onChange={(event) => set({ firstComment: event.target.value })} />
        </Field>
        <Field label={t('name')} optional error={error('title')}>
          <Input value={values.title} onChange={(event) => set({ title: event.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label={t('day')} error={error('day')}>
            <Input type="date" min={today} value={values.day} onChange={(event) => set({ day: event.target.value })} />
          </Field>
          <Field label={t('time')} error={error('time')}>
            <Input type="time" value={values.time} onChange={(event) => set({ time: event.target.value })} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label={t('suggestedTimes')}>
          {SUGGESTED_TIMES.map((time) => (
            <Button key={time} size="sm" variant="secondary" aria-pressed={values.time === time} onClick={() => set({ time })}>
              {timeLabel(time)}
            </Button>
          ))}
        </div>
      </div>
    </PanelDialog>
  );
}
