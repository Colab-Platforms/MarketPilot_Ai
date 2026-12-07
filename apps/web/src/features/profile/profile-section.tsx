'use client';

import { useId, useState, type ReactNode } from 'react';
import { useTranslations } from 'next-intl';
import { Check } from 'lucide-react';
import type { ProfileSectionState } from '@marketpilot/contracts';
import { Alert, SegmentedControl, Switch, cn } from '@marketpilot/ui';
import { useFieldText } from '@/features/fields/field-text';
import { FieldRow } from './field-row';
import { useSetSectionSkipped } from './profile-api';

type Filter = 'all' | 'missing';

interface ProfileSectionProps {
  section: ProfileSectionState;
  position: number;
  count: number;
  canEdit: boolean;
  // The field to open for editing, from "Next best step".
  focusKey?: string | null;
  // Extra content shown above the fields, such as the product catalogue.
  lead?: ReactNode;
}

const isEmpty = (field: ProfileSectionState['fields'][number]) => field.value === null && !field.display;

// "Use in posts": off means the section does not apply to this business, so it stops
// counting toward the profile. Values already in it are kept.
function UseInPosts({ section }: { section: ProfileSectionState }) {
  const t = useTranslations('brand.section');
  const labelId = useId();
  const toggle = useSetSectionSkipped();
  return (
    <div className="flex min-h-touch items-center gap-3">
      <span id={labelId} className="flex flex-col">
        <span className="text-body font-semibold">{t('useInPosts')}</span>
        <span className="text-caption font-medium text-ink-tertiary">
          {section.skipped ? t('off') : t('on')}
        </span>
      </span>
      <Switch
        aria-labelledby={labelId}
        checked={!section.skipped}
        disabled={toggle.isPending}
        onCheckedChange={(on) => toggle.mutate({ id: section.id, skipped: !on })}
      />
      {toggle.isError ? (
        <span role="alert" className="text-caption text-danger">
          {t('toggleError')}
        </span>
      ) : null}
    </div>
  );
}

export function ProfileSection({ section, position, count, canEdit, focusKey, lead }: ProfileSectionProps) {
  const t = useTranslations('brand.section');
  const fieldText = useFieldText();
  const [filter, setFilter] = useState<Filter>('all');
  const visible = section.fields.filter((f) => !f.hidden);
  const missing = visible.filter(isEmpty);
  const rows = filter === 'missing' ? missing : visible;
  const counted = section.total > 0 && !section.skipped;

  return (
    <section
      id={`section-${section.id}`}
      aria-labelledby={`heading-${section.id}`}
      className="overflow-hidden rounded-xl border border-line bg-surface"
    >
      <header className="flex flex-col gap-4 border-b border-line p-5 md:p-6">
        <div className="flex flex-wrap items-start gap-4">
          <div className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="text-caption font-semibold text-ink-tertiary">
              {t('position', { position, count })}
            </span>
            <h2 id={`heading-${section.id}`} className="scroll-mt-24 font-display text-display font-bold">
              {fieldText.sectionTitle(section)}
            </h2>
            <p className="max-w-prose text-body text-ink-secondary md:text-lead">{fieldText.sectionDescription(section)}</p>
          </div>
          {canEdit && section.canSkip ? <UseInPosts section={section} /> : null}
        </div>

        {counted ? (
          <div className="flex min-h-touch flex-wrap items-center gap-4">
            <span role="img" aria-label={t('filled', { filled: section.filled, total: section.total })} className="flex flex-1 items-center gap-3">
              <span aria-hidden="true" className="flex flex-1 gap-1">
                {Array.from({ length: section.total }, (_, i) => (
                  <span key={i} className={cn('h-1 flex-1 rounded-full', i < section.filled ? 'bg-accent' : 'bg-subtle')} />
                ))}
              </span>
              <span aria-hidden="true" className="whitespace-nowrap text-body font-semibold tabular-nums">
                {t('filled', { filled: section.filled, total: section.total })}
              </span>
            </span>
            {missing.length > 0 && missing.length < visible.length ? (
              <SegmentedControl
                options={[
                  { value: 'all', label: t('all') },
                  { value: 'missing', label: t('missing') },
                ]}
                value={filter}
                onChange={setFilter}
                label={t('show')}
              />
            ) : null}
          </div>
        ) : null}

        {section.skipped ? (
          <p role="status" className="rounded-lg bg-highlight-subtle px-4 py-3 text-body text-highlight-text">
            {t('skippedNote')}
          </p>
        ) : null}
      </header>

      {section.skipped || !lead ? null : <div className="border-b border-line p-5 md:p-6">{lead}</div>}

      {section.skipped ? null : rows.length === 0 && filter === 'missing' ? (
        <p role="status" className="flex items-center gap-3 px-6 py-8 text-heading text-success">
          <Check className="size-5" strokeWidth={2.4} aria-hidden="true" />
          {t('nothingMissing')}
        </p>
      ) : (
        <div className="flex flex-col">
          {rows.map((field, i) => (
            <FieldRow key={field.key} field={field} canEdit={canEdit} first={i === 0} startOpen={field.key === focusKey} />
          ))}
        </div>
      )}

      {!canEdit && !section.skipped ? (
        <div className="px-5 pb-5 md:px-6">
          <Alert tone="info">{t('readOnly')}</Alert>
        </div>
      ) : null}
    </section>
  );
}
