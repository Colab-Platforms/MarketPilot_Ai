'use client';

import { useTranslations } from 'next-intl';
import type { ProfileFieldState, ProfileSectionState } from '@marketpilot/contracts';

type Lookup = { (key: string): string; has(key: string): boolean };

// The registry in packages/contracts holds the English text for every section and field. A
// catalog entry, found by the stable section id or field key, replaces it; without one the
// English still shows, so a new field never breaks a Hindi screen.
export function useFieldText() {
  const t = useTranslations('brand') as unknown as Lookup;
  const text = (key: string, fallback: string) => (t.has(key) ? t(key) : fallback);

  return {
    sectionTitle: (s: Pick<ProfileSectionState, 'id' | 'title'>) => text(`sections.${s.id}.title`, s.title),
    sectionDescription: (s: Pick<ProfileSectionState, 'id' | 'description'>) =>
      text(`sections.${s.id}.description`, s.description),
    label: (f: Pick<ProfileFieldState, 'key' | 'label'>) => text(`fieldLabels.${f.key}`, f.label),
    helper: (f: Pick<ProfileFieldState, 'key' | 'helper'>) =>
      f.helper ? text(`fieldHelpers.${f.key}`, f.helper) : f.helper,
    option: (f: Pick<ProfileFieldState, 'key'>, option: { value: string; label: string }) =>
      text(`fieldOptions.${f.key}.${option.value}`, option.label),
  };
}
