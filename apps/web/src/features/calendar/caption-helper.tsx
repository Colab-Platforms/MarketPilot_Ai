'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { useMutation } from '@tanstack/react-query';
import {
  CAPTION_NOTE_MAX_CHARS,
  captionSuggestionsSchema,
  type PostPlatform,
  type SuggestCaptionInput,
} from '@marketpilot/contracts';
import { Alert, Button, Field, Input } from '@marketpilot/ui';
import { apiRequest } from '@/lib/api-client';

interface CaptionHelperProps {
  assetIds: string[];
  platforms: PostPlatform[];
  onPick: (caption: string, hashtags: string[]) => void;
}

export function CaptionHelper({ assetIds, platforms, onPick }: CaptionHelperProps) {
  const t = useTranslations('calendar.caption');
  const [note, setNote] = useState('');
  const suggest = useMutation({
    mutationFn: async (body: SuggestCaptionInput) =>
      captionSuggestionsSchema.parse(await apiRequest('/posts/caption', { method: 'POST', body })),
  });
  const ready = assetIds.length > 0 && platforms.length > 0;

  return (
    <div className="flex flex-col gap-3">
      <Field
        label={t('label')}
        optional
        helper={ready ? t('helperReady') : t('helperNotReady')}
      >
        <Input maxLength={CAPTION_NOTE_MAX_CHARS} value={note} onChange={(event) => setNote(event.target.value)} />
      </Field>
      <div>
        <Button
          size="sm"
          variant="secondary"
          disabled={!ready}
          loading={suggest.isPending}
          onClick={() => suggest.mutate({ assetIds, platforms, note })}
        >
          {suggest.data ? t('writeAgain') : t('write')}
        </Button>
      </div>
      {suggest.isError ? <Alert tone="danger">{suggest.error.message}</Alert> : null}
      {suggest.data ? (
        <ul className="flex flex-col gap-2" aria-label={t('suggestions')}>
          {suggest.data.options.map((option, index) => (
            <li key={index} className="flex flex-col items-start gap-2 rounded-md border p-3">
              <p className="whitespace-pre-line text-body">{option.caption}</p>
              <p className="text-caption">{option.hashtags.map((tag) => `#${tag}`).join(' ')}</p>
              <Button size="sm" variant="ghost" onClick={() => onPick(option.caption, option.hashtags)}>
                {t('use')}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
