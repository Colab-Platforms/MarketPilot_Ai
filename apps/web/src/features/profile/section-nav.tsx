'use client';

import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ProfileSectionState } from '@marketpilot/contracts';
import { cn } from '@marketpilot/ui';
import { useFieldText } from '@/features/fields/field-text';
import { SECTION_GROUPS, sectionsOf, tally } from './section-groups';

interface SectionNavProps {
  sections: ProfileSectionState[];
  activeId: string;
  onChoose: (id: string) => void;
}

const focusRing = 'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent';

// Desktop: the sections in three group cards. Phones: one row of chips.
export function SectionNav({ sections, activeId, onChoose }: SectionNavProps) {
  const t = useTranslations('brand.nav');
  const tg = useTranslations('brand.groups');
  const fieldText = useFieldText();
  const countText = (s: ProfileSectionState): string | null => {
    if (s.skipped) return t('off');
    return s.total > 0 ? `${s.filled}/${s.total}` : null;
  };
  const spoken = (s: ProfileSectionState): string => {
    if (s.skipped) return t('spokenOff');
    if (s.total === 0) return '';
    return s.filled === s.total ? t('spokenComplete') : t('spokenFilled', { filled: s.filled, total: s.total });
  };
  const groups = SECTION_GROUPS.map((group) => ({ ...group, items: sectionsOf(group, sections) })).filter(
    (g) => g.items.length > 0,
  );
  const grouped = new Set(groups.flatMap((g) => g.items.map((s) => s.id)));
  const loose = sections.filter((s) => !grouped.has(s.id));

  return (
    <>
      <nav aria-label={t('aria')} className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:hidden">
        {sections.map((s) => {
          const on = s.id === activeId;
          return (
            <button
              key={s.id}
              type="button"
              aria-current={on ? 'true' : undefined}
              onClick={() => onChoose(s.id)}
              className={cn(
                'flex min-h-touch shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-body font-semibold',
                focusRing,
                on ? 'border-accent bg-accent text-accent-on' : 'border-line bg-surface text-ink',
              )}
            >
              {fieldText.sectionTitle(s)}
              {countText(s) ? <span className="text-caption tabular-nums opacity-80">{countText(s)}</span> : null}
            </button>
          );
        })}
      </nav>

      <nav aria-label={t('aria')} className="sticky top-24 hidden w-menu shrink-0 flex-col gap-3 lg:flex">
        {[...groups, ...(loose.length > 0 ? [{ id: 'other', name: 'other', items: loose }] : [])].map((group) => {
          const { filled, total } = tally(group.items);
          return (
            <div key={group.id} role="group" aria-labelledby={`nav-${group.id}`} className="overflow-hidden rounded-lg border border-line bg-surface">
              <div className="flex h-control items-center gap-2 border-b border-line px-4">
                <span id={`nav-${group.id}`} className="flex-1 text-label font-bold">
                  {tg(group.id as 'about' | 'marketing' | 'selling' | 'other')}
                </span>
                {total > 0 ? (
                  <span className="text-caption font-semibold tabular-nums text-ink-tertiary">
                    {t('groupCount', { filled, total })}
                  </span>
                ) : null}
              </div>
              <div className="flex flex-col p-1">
                {group.items.map((s) => {
                  const on = s.id === activeId;
                  const done = !s.skipped && s.total > 0 && s.filled === s.total;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      aria-current={on ? 'true' : undefined}
                      onClick={() => onChoose(s.id)}
                      className={cn(
                        'flex min-h-touch items-center gap-3 rounded-md px-3 text-left text-body',
                        focusRing,
                        on ? 'bg-accent-subtle font-semibold text-accent' : 'text-ink hover:bg-subtle',
                      )}
                    >
                      <span className="min-w-0 flex-1">{fieldText.sectionTitle(s)}</span>
                      {done ? (
                        <Check className="size-4 shrink-0 text-success" strokeWidth={2.6} aria-hidden="true" />
                      ) : countText(s) ? (
                        <span
                          aria-hidden="true"
                          className={cn(
                            'text-caption font-semibold tabular-nums',
                            s.filled === 0 && !s.skipped ? 'text-highlight-text' : 'text-ink-tertiary',
                          )}
                        >
                          {countText(s)}
                        </span>
                      ) : null}
                      <span className="sr-only">{spoken(s)}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
    </>
  );
}
