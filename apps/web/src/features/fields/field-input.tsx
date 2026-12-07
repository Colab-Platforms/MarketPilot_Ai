'use client';

import { useTranslations } from 'next-intl';
import type { ProfileFieldState } from '@marketpilot/contracts';
import { Checkbox, Field, FieldGroup, Input, Select, Textarea } from '@marketpilot/ui';
import type { Draft } from './field-draft';
import { useFieldText } from './field-text';

interface FieldInputProps {
  field: ProfileFieldState;
  draft: Draft;
  error?: string;
  hideLabel?: boolean;
  onChange: (draft: Draft) => void;
}

export function FieldInput({ field, draft, error, hideLabel, onChange }: FieldInputProps) {
  const t = useTranslations('brand.input');
  const fieldText = useFieldText();
  const label = fieldText.label(field);
  const baseHelper = fieldText.helper(field);
  const helper = field.kind === 'tags' ? (baseHelper ? `${baseHelper} ${t('commas')}` : t('commas')) : baseHelper;
  const text = Array.isArray(draft) ? '' : draft;

  if (field.kind === 'multiselect') {
    const selected = Array.isArray(draft) ? draft : [];
    return (
      <FieldGroup legend={label} helper={baseHelper} error={error} hideLegend={hideLabel}>
        <div className="flex flex-col gap-1">
          {(field.options ?? []).map((option) => (
            <label key={option.value} className="flex min-h-touch cursor-pointer items-center gap-3 text-body">
              <Checkbox
                checked={selected.includes(option.value)}
                onChange={(event) =>
                  onChange(
                    event.target.checked ? [...selected, option.value] : selected.filter((v) => v !== option.value),
                  )
                }
              />
              {fieldText.option(field, option)}
            </label>
          ))}
        </div>
      </FieldGroup>
    );
  }

  return (
    <Field label={label} helper={helper} error={error} hideLabel={hideLabel}>
      {field.kind === 'textarea' ? (
        <Textarea rows={4} value={text} maxLength={field.maxLength} onChange={(e) => onChange(e.target.value)} />
      ) : field.kind === 'select' || field.kind === 'yesno' ? (
        <Select value={text} onChange={(e) => onChange(e.target.value)}>
          {field.required ? null : <option value="">{t('notSet')}</option>}
          {field.kind === 'yesno' ? (
            <>
              <option value="yes">{t('yes')}</option>
              <option value="no">{t('no')}</option>
            </>
          ) : (
            (field.options ?? []).map((o) => (
              <option key={o.value} value={o.value}>
                {fieldText.option(field, o)}
              </option>
            ))
          )}
        </Select>
      ) : (
        <Input
          value={text}
          onChange={(e) => onChange(e.target.value)}
          maxLength={field.maxLength}
          type={field.kind === 'date' ? 'date' : field.kind === 'email' ? 'email' : 'text'}
          inputMode={
            field.kind === 'phone'
              ? 'tel'
              : field.kind === 'url'
                ? 'url'
                : field.kind === 'number' || field.kind === 'year' || field.kind === 'money'
                  ? 'numeric'
                  : undefined
          }
        />
      )}
    </Field>
  );
}
