'use client';

import { useState } from 'react';
import { POST_CAPTION_MAX_CHARS, POST_HASHTAGS_MAX, SUGGESTED_TIMES, type PostPlatform } from '@marketpilot/contracts';
import { Alert, Button, Checkbox, Field, FieldGroup, Input, PanelDialog, Textarea } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { usePostCommand } from './calendar-api';
import { ChosenMedia } from './chosen-media';
import { CaptionHelper } from './caption-helper';
import { buildCommand, initialValues, type ComposerSeed, type ComposerValues } from './composer-form';
import { timeLabel } from './dates';
import { MediaPicker } from './media-picker';
import { PLATFORM_LABEL } from './post-display';

const PLATFORMS: PostPlatform[] = ['instagram', 'facebook'];

export function ComposerDialog({ seed, today, onClose }: { seed: ComposerSeed; today: string; onClose: () => void }) {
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
    const built = buildCommand(values, seed.post, idempotencyKey);
    if ('errors' in built) return setErrors(built.errors);
    setErrors({});
    command.mutate(built.command, { onSuccess: onClose });
  };

  return (
    <PanelDialog
      title={seed.post ? 'Edit post' : 'New post'}
      onClose={onClose}
      footer={
        <div className="flex flex-wrap items-center justify-end gap-2">
          {Object.keys(errors).length ? <p role="alert" className="text-caption text-danger">Check the highlighted fields.</p> : null}
          <Button variant="ghost" onClick={onClose}>
            Cancel
          </Button>
          <Button loading={command.isPending} onClick={submit}>
            {values.day ? 'Save to calendar' : 'Save without a date'}
          </Button>
        </div>
      }
    >
      <div className="flex flex-col gap-4 p-4 md:p-6">
        {command.isError ? <Alert tone="danger">{command.error.message}</Alert> : null}
        <FieldGroup legend="What to post" error={error('assetIds')}>
          {startedWithFiles && !choosing && values.assetIds.length > 0 ? (
            <ChosenMedia assetIds={values.assetIds} knownMedia={seed.post?.media ?? []} onChange={() => setChoosing(true)} />
          ) : (
            <MediaPicker value={values.assetIds} onChange={(assetIds) => set({ assetIds })} />
          )}
        </FieldGroup>
        <FieldGroup legend="Post on" error={error('platforms')}>
          <div className="flex flex-wrap gap-4">
            {PLATFORMS.map((platform) => (
              <label key={platform} className="flex min-h-touch items-center gap-2 text-body">
                <Checkbox
                  checked={values.platforms.includes(platform)}
                  onChange={(event) =>
                    set({ platforms: event.target.checked ? [...values.platforms, platform] : values.platforms.filter((p) => p !== platform) })
                  }
                />
                {PLATFORM_LABEL[platform]}
              </label>
            ))}
          </div>
        </FieldGroup>
        <CaptionHelper
          assetIds={values.assetIds}
          platforms={values.platforms}
          onPick={(caption, hashtags) => set({ caption, hashtags: hashtags.map((tag) => `#${tag}`).join(' ') })}
        />
        <Field label="Caption" error={error('caption')} helper={`${values.caption.length} / ${POST_CAPTION_MAX_CHARS}`}>
          <Textarea rows={5} value={values.caption} onChange={(event) => set({ caption: event.target.value })} />
        </Field>
        <Field label="Hashtags" optional error={error('hashtags')} helper={`Up to ${POST_HASHTAGS_MAX}, separated by spaces`}>
          <Input value={values.hashtags} onChange={(event) => set({ hashtags: event.target.value })} />
        </Field>
        <Field label="Link" optional error={error('linkUrl')} helper="Clickable on Facebook, not in an Instagram caption">
          <Input type="url" value={values.linkUrl} onChange={(event) => set({ linkUrl: event.target.value })} />
        </Field>
        <Field label="First comment" optional error={error('firstComment')}>
          <Textarea rows={2} value={values.firstComment} onChange={(event) => set({ firstComment: event.target.value })} />
        </Field>
        <Field label="Name on the calendar" optional error={error('title')}>
          <Input value={values.title} onChange={(event) => set({ title: event.target.value })} />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Day" error={error('day')}>
            <Input type="date" min={today} value={values.day} onChange={(event) => set({ day: event.target.value })} />
          </Field>
          <Field label="Time (India)" error={error('time')}>
            <Input type="time" value={values.time} onChange={(event) => set({ time: event.target.value })} />
          </Field>
        </div>
        <div className="flex flex-wrap gap-2" role="group" aria-label="Suggested times">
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
