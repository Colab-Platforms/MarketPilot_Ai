'use client';

import { useState } from 'react';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Field, Input, Select, cn } from '@marketpilot/ui';
import {
  DEFAULT_LEAD_TARGET,
  LEAD_TYPE_OPTIONS,
  MAX_LEAD_TYPES,
  type LeadScope,
  type StartLeadSearchInput,
} from '@marketpilot/contracts';
import { ApiError } from '@/lib/api-client';
import { useStartLeadSearch } from './leads-api';

const SCOPES: readonly LeadScope[] = ['city', 'state', 'country'];
const TARGETS = [25, 50, 100, 200, 500] as const;

interface SearchFormProps {
  editing: boolean;
  defaults: { city: string | null; state: string | null };
  previous?: { leadTypes: string[]; scope: LeadScope; city: string | null; state: string | null; targetCount: number } | null;
  onDone: () => void;
  onCancel: () => void;
}

export function SearchForm({ editing, defaults, previous, onDone, onCancel }: SearchFormProps) {
  const t = useTranslations('leads.form');
  const start = useStartLeadSearch();
  const [types, setTypes] = useState<string[]>(previous?.leadTypes ?? []);
  const [scope, setScope] = useState<LeadScope>(previous?.scope ?? 'city');
  const [city, setCity] = useState(previous?.city ?? defaults.city ?? '');
  const [state, setState] = useState(previous?.state ?? defaults.state ?? '');
  const [target, setTarget] = useState<number>(previous?.targetCount ?? DEFAULT_LEAD_TARGET);

  const placeReady = scope === 'country' || (scope === 'city' ? city.trim().length > 1 : state.trim().length > 1);
  const ready = types.length > 0 && placeReady;

  function toggle(type: string) {
    setTypes((current) =>
      current.includes(type) ? current.filter((x) => x !== type) : current.length >= MAX_LEAD_TYPES ? current : [...current, type],
    );
  }

  function submit() {
    const input: StartLeadSearchInput = {
      leadTypes: types as StartLeadSearchInput['leadTypes'],
      scope,
      targetCount: target,
      ...(scope === 'city' && { city: city.trim() }),
      ...(scope !== 'country' && state.trim() && { state: state.trim() }),
    };
    start.mutate(input, { onSuccess: onDone });
  }

  const error = start.error instanceof ApiError ? start.error.message : start.error ? t('failed') : null;

  return (
    <section aria-labelledby="lead-form-title" className="flex flex-col gap-6 rounded-lg border border-line bg-surface p-4 md:p-6">
      <div className="flex flex-col gap-1">
        <h2 id="lead-form-title" className="font-display text-title font-bold">
          {editing ? t('titleEdit') : t('titleNew')}
        </h2>
        <p className="max-w-[68ch] text-ink-secondary">{editing ? t('subEdit') : t('subNew')}</p>
      </div>

      <fieldset className="flex flex-col gap-2">
        <legend className="text-label text-ink">{t('kinds', { max: MAX_LEAD_TYPES })}</legend>
        <div className="flex flex-wrap gap-2">
          {LEAD_TYPE_OPTIONS.map((type) => {
            const on = types.includes(type);
            return (
              <button
                key={type}
                type="button"
                aria-pressed={on}
                onClick={() => toggle(type)}
                className={cn(
                  'inline-flex min-h-touch items-center gap-2 rounded-full border px-4 text-body transition-colors duration-fast ease-standard',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface',
                  on ? 'border-accent bg-accent-subtle font-semibold text-accent' : 'border-line bg-surface text-ink-secondary hover:bg-subtle',
                )}
              >
                {on ? <Check className="size-4" strokeWidth={2.5} aria-hidden="true" /> : null}
                {type}
              </button>
            );
          })}
        </div>
      </fieldset>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        <Field label={t('scope')}>
          <Select value={scope} onChange={(event) => setScope(event.target.value as LeadScope)}>
            {SCOPES.map((value) => (
              <option key={value} value={value}>
                {t(`scopes.${value}`)}
              </option>
            ))}
          </Select>
        </Field>
        {scope === 'city' ? (
          <Field label={t('city')}>
            <Input value={city} onChange={(event) => setCity(event.target.value)} maxLength={120} autoComplete="off" />
          </Field>
        ) : null}
        {scope === 'state' ? (
          <Field label={t('state')}>
            <Input value={state} onChange={(event) => setState(event.target.value)} maxLength={120} autoComplete="off" />
          </Field>
        ) : null}
        <Field label={t('count')}>
          <Select value={target} onChange={(event) => setTarget(Number(event.target.value))}>
            {TARGETS.map((value) => (
              <option key={value} value={value}>
                {value}
              </option>
            ))}
          </Select>
        </Field>
      </div>
      {scope === 'country' ? <p className="-mt-3 text-caption text-ink-tertiary">{t('countryNote')}</p> : null}

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <div className="flex flex-wrap items-center gap-3">
        <Button onClick={submit} disabled={!ready} loading={start.isPending}>
          {t('run')}
        </Button>
        {editing ? (
          <Button variant="secondary" onClick={onCancel} disabled={start.isPending}>
            {t('cancel')}
          </Button>
        ) : null}
        <span className="text-body text-ink-secondary">{t('note')}</span>
      </div>
    </section>
  );
}
