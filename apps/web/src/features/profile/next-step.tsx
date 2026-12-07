'use client';

import { useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ProfileFieldState, ProfileSectionState } from '@marketpilot/contracts';
import { Button } from '@marketpilot/ui';
import { useFieldText } from '@/features/fields/field-text';

export interface Suggestion {
  section: ProfileSectionState;
  field: ProfileFieldState;
}

// Empty details the owner can fill in, from the least complete sections first.
export function suggestionsFrom(sections: ProfileSectionState[]): Suggestion[] {
  return sections
    .filter((s) => !s.skipped && s.total > 0 && s.filled < s.total)
    .sort((a, b) => a.filled / a.total - b.filled / b.total)
    .flatMap((section) =>
      section.fields
        .filter((f) => !f.hidden && f.editable && f.value === null && !f.display && f.kind !== 'images')
        .map((field) => ({ section, field })),
    );
}

const lowerFirst = (text: string) => text.charAt(0).toLowerCase() + text.slice(1);

interface NextStepProps {
  suggestions: Suggestion[];
  onOpen: (suggestion: Suggestion) => void;
}

export function NextStep({ suggestions, onOpen }: NextStepProps) {
  const t = useTranslations('brand.next');
  const fieldText = useFieldText();
  const [index, setIndex] = useState(0);
  if (suggestions.length === 0) return null;
  const current = suggestions[index % suggestions.length]!;

  return (
    <section aria-labelledby="next-step-title" className="flex flex-wrap items-center gap-4 rounded-xl bg-accent-subtle p-5 md:gap-6 md:px-6">
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="text-caption font-semibold text-accent">
          {t('label', { count: suggestions.length })}
        </span>
        <h2 id="next-step-title" className="text-heading">
          {t('title', { label: lowerFirst(fieldText.label(current.field)) })}
        </h2>
        <span className="text-body text-ink-secondary">
          {fieldText.helper(current.field) ??
            t('fallback', {
              section: fieldText.sectionTitle(current.section),
              description: lowerFirst(fieldText.sectionDescription(current.section)),
            })}
        </span>
      </span>
      <span className="flex w-full items-center gap-2 md:w-auto">
        {suggestions.length > 1 ? (
          <Button variant="ghost" className="min-h-touch flex-1 font-semibold text-accent md:flex-none" onClick={() => setIndex((i) => i + 1)}>
            {t('skip')}
          </Button>
        ) : null}
        <Button className="min-h-touch flex-1 md:flex-none" onClick={() => onOpen(current)}>
          {t('add')}
          <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
        </Button>
      </span>
    </section>
  );
}
