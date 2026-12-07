'use client';

import { useState } from 'react';
import Image from 'next/image';
import { useTranslations } from 'next-intl';
import { Globe, RefreshCw } from 'lucide-react';
import type { ProfileResponse } from '@marketpilot/contracts';
import { Alert, Button, Skeleton, Spinner, cn } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { ReviewCandidates } from '@/features/scan/review-candidates';
import { hostOf } from '@/features/scan/review-format';
import { useReviewSelection } from '@/features/scan/use-review-selection';
import { isScanActive, useApplyScanReview, useProfileScan, useStartProfileScan } from './profile-api';

interface ScanPanelProps {
  brand: ProfileResponse['brand'];
  logoUrl: string | null;
  canEdit: boolean;
  onAddWebsite: () => void;
  // The page title and completeness ring, shown beside the website status.
  lead: React.ReactNode;
}

export function ScanPanel({ brand, logoUrl, canEdit, onAddWebsite, lead }: ScanPanelProps) {
  const t = useTranslations('brand.scan');
  const query = useProfileScan();
  const start = useStartProfileScan();
  const apply = useApplyScanReview();
  const [dismissed, setDismissed] = useState(false);
  const [serverErrors, setServerErrors] = useState<Record<string, string>>({});
  const [applyError, setApplyError] = useState<string | null>(null);

  const scan = query.data?.scan ?? null;
  const candidates = scan?.candidates ?? [];
  const selection = useReviewSelection(candidates);
  const active = start.isPending || isScanActive(scan);
  const failed = scan?.status === 'failed' || scan?.status === 'cancelled';
  const hasResults = !active && !failed && candidates.length > 0 && !dismissed;

  function read(force: boolean) {
    setDismissed(false);
    setApplyError(null);
    start.mutate(force);
  }

  function onApply() {
    const decisions = selection.buildDecisions();
    if (!decisions) return;
    setApplyError(null);
    apply.mutate(decisions, {
      onError: (error) => {
        if (error instanceof ApiError && Object.keys(error.fields).length > 0) setServerErrors(error.fields);
        setApplyError(error instanceof ApiError ? error.message : t('error'));
      },
    });
  }

  const title = brand.websiteUrl ? t('titleHost', { host: hostOf(brand.websiteUrl) }) : t('titleNone');
  const note = active
    ? scan?.stage === 'understanding'
      ? t('understanding')
      : scan && scan.pagesDiscovered > 0
        ? t('progress', { fetched: scan.pagesFetched, discovered: scan.pagesDiscovered })
        : t('opening')
    : brand.websiteUrl
      ? t('again')
      : t('addPrompt');
  const showBody =
    query.isError ||
    start.isError ||
    active ||
    hasResults ||
    (!active && scan && !failed && Boolean(scan.ai.message) && scan.ai.status !== 'ok') ||
    (!active && scan && (failed || (candidates.length === 0 && Boolean(scan.message)))) ||
    (!active && apply.isSuccess && !hasResults);

  return (
    <section className="overflow-hidden rounded-xl border border-line bg-surface">
      <div className="grid 2xl:grid-cols-2">
        <div className="flex items-center gap-4 p-5 md:gap-6 md:p-6">{lead}</div>
        <div className="flex flex-wrap items-center gap-3 border-t border-line p-5 md:p-6 2xl:border-l 2xl:border-t-0">
          {logoUrl ? (
            <span className="relative h-control w-control shrink-0 overflow-hidden rounded-lg border border-line bg-surface">
              <Image src={logoUrl} alt={t('logoAlt')} fill unoptimized className="object-contain p-0.5" />
            </span>
          ) : (
            <span aria-hidden="true" className="flex h-control w-control shrink-0 items-center justify-center rounded-lg bg-subtle text-ink-secondary">
              <Globe className="size-5" strokeWidth={2} />
            </span>
          )}
          <span className="flex min-w-0 flex-1 flex-col" role={active ? 'status' : undefined} aria-live={active ? 'polite' : undefined}>
            <span className="truncate text-body font-semibold">{title}</span>
            <span className="flex items-center gap-2 text-caption text-ink-tertiary">
              {active ? <Spinner /> : null}
              {note}
            </span>
          </span>
          {canEdit && !active ? (
            brand.websiteUrl ? (
              <Button variant="secondary" className="min-h-touch w-full md:w-auto" onClick={() => read(true)}>
                <RefreshCw className="size-4" strokeWidth={2} aria-hidden="true" />
                {scan ? t('readAgain') : t('read')}
              </Button>
            ) : (
              <Button variant="secondary" className="min-h-touch w-full md:w-auto" onClick={onAddWebsite}>
                {t('addWebsite')}
              </Button>
            )
          ) : null}
        </div>
      </div>

      {showBody ? (
        <div className={cn('flex flex-col gap-4 border-t border-line p-5 md:p-6', hasResults && 'bg-canvas')}>
          {query.isError ? <Alert tone="danger">{t('checkError')}</Alert> : null}
          {start.isError ? (
            <Alert tone="danger">
              {start.error instanceof ApiError ? start.error.message : t('startError')}
            </Alert>
          ) : null}
          {active ? <Skeleton className="h-control w-full" /> : null}

          {!active && scan && !failed && scan.ai.message && scan.ai.status !== 'ok' ? (
            <Alert tone="info">{t('aiStillShown', { message: scan.ai.message })}</Alert>
          ) : null}
          {!active && scan && (failed || (candidates.length === 0 && scan.message)) ? (
            <Alert tone="info">{scan.message ?? t('nothingFound')}</Alert>
          ) : null}

          {hasResults ? (
            <div className="flex flex-col gap-6">
              <div>
                <h3 className="font-display text-title font-bold">{t('found', { count: candidates.length })}</h3>
                <p className="text-body text-ink-secondary">
                  {t('foundHelp')}
                </p>
              </div>
              <ReviewCandidates
                candidates={candidates}
                brandName={brand.name}
                host={brand.websiteUrl ? hostOf(brand.websiteUrl) : hostOf(scan?.url ?? '')}
                rows={selection.rowsFor(serverErrors, (id) => setServerErrors(({ [id]: _cleared, ...rest }) => rest))}
              />
              {applyError ? <Alert tone="danger">{applyError}</Alert> : null}
              <div className="flex flex-wrap justify-end gap-2">
                <Button variant="ghost" className="min-h-touch" onClick={() => setDismissed(true)} disabled={apply.isPending}>
                  {t('notNow')}
                </Button>
                <Button className="min-h-touch" onClick={onApply} loading={apply.isPending}>
                  {t('addToProfile')}
                </Button>
              </div>
            </div>
          ) : null}

          {!active && apply.isSuccess && !hasResults ? (
            <Alert tone="success">{t('applied')}</Alert>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
