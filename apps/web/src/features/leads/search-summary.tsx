'use client';

import { MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Alert, Button } from '@marketpilot/ui';
import type { LeadSearch } from '@marketpilot/contracts';

function listOf(items: string[], and: string): string {
  if (items.length <= 1) return items[0] ?? '';
  return `${items.slice(0, -1).join(', ')} ${and} ${items[items.length - 1]}`;
}

interface SearchSummaryProps {
  search: LeadSearch;
  total: number;
  onChange: () => void;
}

export function SearchSummary({ search, total, onChange }: SearchSummaryProps) {
  const t = useTranslations('leads.summary');
  const running = search.status === 'pending' || search.status === 'processing';
  const place =
    search.scope === 'city'
      ? (search.city ?? '')
      : search.scope === 'state'
        ? t('wholeState', { state: search.state ?? '' })
        : t('wholeCountry');
  const progress =
    search.citiesTotal !== null && search.citiesSearched !== null
      ? t('cities', { done: search.citiesSearched, total: search.citiesTotal })
      : '';

  return (
    <div className="flex flex-col gap-3">
      <section aria-label={t('label')} className="flex flex-wrap items-center gap-4 rounded-lg border border-line bg-surface p-4">
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-md bg-accent-subtle text-accent">
          <MapPin className="size-5" strokeWidth={2} />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-lead font-semibold text-ink">{t('looking', { types: listOf(search.leadTypes, t('and')), place })}</p>
          <p className="text-body text-ink-secondary" aria-live="polite">
            {running ? `${t('running')} ${progress}`.trim() : t('done', { count: total })}
          </p>
        </div>
        {running ? null : (
          <Button variant="secondary" onClick={onChange}>
            {t('change')}
          </Button>
        )}
      </section>
      {search.status === 'partially_completed' && search.message ? <Alert tone="warning">{search.message}</Alert> : null}
      {search.status === 'failed' ? <Alert tone="danger">{search.message ?? t('failed')}</Alert> : null}
    </div>
  );
}
