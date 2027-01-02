'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Plus } from 'lucide-react';
import { instagramHandleSchema } from '@marketpilot/contracts';
import { Alert, Button, Field, Input } from '@marketpilot/ui';
import { useCompetitors } from '@/features/profile/competitors/competitor-api';
import { ApiError } from '@/lib/api-client';
import { useTrackAccount } from './research-api';

// Instagram links already found on competitors' own websites.
function useSuggestedHandles(tracked: string[]): string[] {
  const competitors = useCompetitors().data?.competitors ?? [];
  const handles = competitors.flatMap((competitor) =>
    (competitor.research.profile?.socials ?? []).flatMap((social) => {
      if (social.provider !== 'instagram') return [];
      const handle = instagramHandleSchema.safeParse(social.url);
      return handle.success ? [handle.data] : [];
    }),
  );
  return [...new Set(handles)].filter((handle) => !tracked.includes(handle));
}

export function AddAccount({ tracked }: { tracked: string[] }) {
  const t = useTranslations('research.add');
  const track = useTrackAccount();
  const [value, setValue] = useState('');
  const [invalid, setInvalid] = useState(false);
  const suggestions = useSuggestedHandles(tracked);

  const add = (raw: string) => {
    const handle = instagramHandleSchema.safeParse(raw);
    setInvalid(!handle.success);
    if (handle.success) track.mutate(handle.data, { onSuccess: () => setValue('') });
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    add(value);
  };

  return (
    <div className="flex flex-col gap-3">
      <form onSubmit={submit} className="flex flex-col gap-2 sm:flex-row sm:items-end">
        <Field label={t('label')} helper={t('helper')} error={invalid ? t('invalid') : undefined} className="min-w-0 flex-1">
          <Input value={value} onChange={(e) => setValue(e.target.value)} autoCapitalize="none" autoCorrect="off" />
        </Field>
        <Button type="submit" loading={track.isPending} disabled={!value.trim()}>
          <Plus className="size-4" strokeWidth={1.5} aria-hidden="true" />
          {t('submit')}
        </Button>
      </form>
      {suggestions.length > 0 ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-caption text-ink-secondary">{t('suggested')}</span>
          {suggestions.map((handle) => (
            <Button key={handle} variant="secondary" size="sm" disabled={track.isPending} onClick={() => add(handle)}>
              @{handle}
            </Button>
          ))}
        </div>
      ) : null}
      {track.isError ? (
        <Alert tone="danger">{track.error instanceof ApiError ? track.error.message : t('failed')}</Alert>
      ) : null}
    </div>
  );
}
