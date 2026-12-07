'use client';

import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Pencil, Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { MAX_FIELD_IMAGES, type FieldStatus, type ProfileFieldState } from '@marketpilot/contracts';
import { Button, cn } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { fromDraft, isChanged, toDraft, validateDraft, type Draft } from '@/features/fields/field-draft';
import { FieldInput } from '@/features/fields/field-input';
import { useFieldText } from '@/features/fields/field-text';
import { ImageListInput } from '@/features/media/image-list-input';
import { FieldValueView } from './field-display';
import { LogoInput } from './logo-input';
import { useUpdateProfile } from './profile-api';

const SOURCES: Partial<Record<FieldStatus, string>> = {
  owner: 'bg-success',
  website: 'bg-accent',
  ai: 'bg-warning',
  connected: 'bg-info',
  derived: 'bg-line-strong',
};

const SAVED_FOR_MS = 2500;

interface FieldRowProps {
  field: ProfileFieldState;
  canEdit: boolean;
  // Opens the row for editing when the owner arrives from "Next best step".
  startOpen?: boolean;
  first?: boolean;
}

// One profile detail: its value with an Edit button, or an inline editor that saves just this field.
export function FieldRow({ field, canEdit, startOpen = false, first = false }: FieldRowProps) {
  const t = useTranslations('brand.field');
  const fieldText = useFieldText();
  const label = fieldText.label(field);
  const helper = fieldText.helper(field);
  const [draft, setDraft] = useState<Draft | null>(startOpen && field.editable ? toDraft(field) : null);
  const [error, setError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saved, setSaved] = useState(false);
  const update = useUpdateProfile();
  const rowRef = useRef<HTMLDivElement>(null);
  const empty = field.value === null && !field.display;
  const sourceDot = empty ? undefined : SOURCES[field.status];

  useEffect(() => {
    if (startOpen) rowRef.current?.scrollIntoView({ block: 'center', behavior: 'smooth' });
  }, [startOpen]);

  useEffect(() => {
    if (!saved) return;
    const timer = window.setTimeout(() => setSaved(false), SAVED_FOR_MS);
    return () => window.clearTimeout(timer);
  }, [saved]);

  function change(next: Draft) {
    setDraft(next);
    setError(null);
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (draft === null || uploading) return;
    if (!isChanged(field, draft)) return setDraft(null);
    const message = validateDraft(field, draft);
    if (message) return setError(message);
    update.mutate(
      { values: { [field.key]: fromDraft(field, draft) } },
      {
        onSuccess: () => {
          setDraft(null);
          setSaved(true);
        },
        onError: (e) =>
          setError(e instanceof ApiError ? (e.fields[field.key] ?? e.message) : t('error')),
      },
    );
  }

  return (
    <div
      ref={rowRef}
      id={`field-${field.key}`}
      className={cn(
        'grid scroll-mt-24 gap-2 px-5 py-4 md:grid-cols-3 md:gap-6 md:px-6',
        !first && 'border-t border-line',
        startOpen && 'bg-accent-subtle',
      )}
    >
      <div className="flex flex-col gap-0.5 pt-0.5">
        <span className="text-body font-semibold">{label}</span>
        {helper ? <span className="text-caption font-medium text-ink-tertiary">{helper}</span> : null}
      </div>

      <div className="min-w-0 md:col-span-2">
        {draft !== null ? (
          <form onSubmit={onSubmit} noValidate className="flex flex-col gap-3">
            {field.kind === 'images' ? (
              <ImageListInput
                label={label}
                helper={helper ?? undefined}
                purpose="reference_post"
                max={MAX_FIELD_IMAGES}
                urls={Array.isArray(draft) ? draft : []}
                onChange={(apply) => {
                  setDraft((current) => apply(Array.isArray(current) ? current : []));
                  setError(null);
                }}
                onUploadingChange={setUploading}
                error={error ?? undefined}
              />
            ) : field.key === 'logoUrl' ? (
              <LogoInput
                label={label}
                value={Array.isArray(draft) ? '' : draft}
                error={error ?? undefined}
                onChange={change}
                onUploadingChange={setUploading}
              />
            ) : (
              <FieldInput field={field} draft={draft} error={error ?? undefined} hideLabel onChange={change} />
            )}
            <div className="flex flex-wrap items-center gap-2">
              <Button type="submit" className="min-h-touch px-5" loading={update.isPending} disabled={uploading}>
                {uploading ? t('uploading') : t('save')}
              </Button>
              <Button
                type="button"
                variant="ghost"
                className="min-h-touch font-semibold text-accent"
                disabled={update.isPending}
                onClick={() => {
                  setDraft(null);
                  setError(null);
                }}
              >
                {t('cancel')}
              </Button>
            </div>
          </form>
        ) : (
          <div className="flex items-start gap-3">
            <div className="flex min-w-0 flex-1 flex-col gap-2 [&_p]:text-lead">
              <FieldValueView field={field} />
              {saved ? (
                <span role="status" className="flex items-center gap-1 text-caption font-semibold text-success">
                  <Check className="size-4" strokeWidth={2.8} aria-hidden="true" />
                  {t('saved')}
                </span>
              ) : sourceDot ? (
                <span className="flex items-center gap-2 text-caption font-medium text-ink-tertiary">
                  <span aria-hidden="true" className={cn('size-2 rounded-full', sourceDot)} />
                  {t(`sources.${field.status as 'owner' | 'website' | 'ai' | 'connected' | 'derived'}`)}
                </span>
              ) : null}
            </div>
            {canEdit && field.editable ? (
              <Button
                type="button"
                variant="ghost"
                aria-label={empty ? t('addAria', { label }) : t('editAria', { label })}
                className="-mt-2 min-h-touch shrink-0 px-3 font-semibold text-accent"
                onClick={() => setDraft(toDraft(field))}
              >
                {empty ? (
                  <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                ) : (
                  <Pencil className="size-4" strokeWidth={2} aria-hidden="true" />
                )}
                <span className="hidden md:inline">{empty ? t('add') : t('edit')}</span>
              </Button>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
