'use client';

import { useEffect, useRef } from 'react';
import { Info, RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { OnboardingState, ScanCandidate, ScanState } from '@marketpilot/contracts';
import { Alert, Button, Progress, Skeleton, Spinner } from '@marketpilot/ui';
import { ReviewCandidates } from '@/features/scan/review-candidates';
import { useReviewSelection } from '@/features/scan/use-review-selection';
import { isScanActive, useScan, useStartScan } from './onboarding-api';
import { StepFrame } from './step-frame';
import { useStepSubmit } from './use-step-submit';

function hostOf(url: string): string {
  try {
    return new URL(url).hostname.replace(/^www\./, '');
  } catch {
    return url;
  }
}

// Reading takes most of the bar; understanding (the AI step) the last stretch.
function progressOf(scan: ScanState | null | undefined): number {
  if (!scan) return 5;
  if (scan.stage === 'understanding') return 90;
  if (scan.pagesDiscovered === 0) return 10;
  return 10 + Math.round((scan.pagesFetched / scan.pagesDiscovered) * 70);
}

const PLACEHOLDER_ROWS = ['colours', 'products', 'social', 'audience'] as const;

function Reading({ scan, lookup }: { scan: ScanState | null | undefined; lookup: boolean }) {
  const t = useTranslations('onboarding.review');
  const percent = progressOf(scan);
  const status = lookup
    ? t('status.searching')
    : scan?.stage === 'understanding'
      ? t('status.writing')
      : scan && scan.pagesDiscovered > 0
        ? t('status.read', { fetched: scan.pagesFetched, total: scan.pagesDiscovered })
        : t('status.opening');
  return (
    <div className="mx-auto flex w-full max-w-form flex-col gap-5">
      <p role="status" aria-live="polite" className="flex items-center justify-center gap-3 text-heading font-semibold">
        <Spinner />
        {status}
      </p>
      {lookup ? null : (
        <div className="flex flex-col gap-2">
          <Progress value={percent} max={100} label={t('progressAria')} className="h-2 bg-line" />
          <span className="text-body tabular-nums text-ink-tertiary">{t('percentDone', { percent })}</span>
        </div>
      )}
      <div aria-hidden="true" className="overflow-hidden rounded-xl border border-line bg-surface shadow-card">
        <div className="mk-tour-backdrop h-12" />
        <div className="flex flex-col gap-3 px-5 pb-5">
          <span className="-mt-6 size-12 rounded-lg border-4 border-surface bg-subtle" />
          <Skeleton className="h-5 w-3/5" />
          <Skeleton className="h-3 w-2/5" />
          {PLACEHOLDER_ROWS.map((row) => (
            <div key={row} className="flex flex-col gap-1 border-t border-line pt-3">
              <span className="text-body text-ink-tertiary">{t(`placeholders.${row}`)}</span>
              <Skeleton className="h-6 w-1/2" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function ReviewStep({ state }: { state: OnboardingState }) {
  const t = useTranslations('onboarding.review');
  const { mutate: startScan, isSuccess: started, isError: startFailed, isPending: starting, data: startData } = useStartScan();
  const scanQuery = useScan(started);
  const { submit, saving, fieldErrors, setFieldErrors, formError } = useStepSubmit('review');
  const requested = useRef(false);

  useEffect(() => {
    if (requested.current) return;
    requested.current = true;
    startScan(false);
  }, [startScan]);

  const scan = scanQuery.data?.scan ?? startData?.scan ?? null;
  const active = !startFailed && (!scan || isScanActive(scan));
  const candidates: ScanCandidate[] = scan?.candidates ?? [];
  const failed = scan?.status === 'failed' || scan?.status === 'cancelled';
  const hasResults = !active && !failed && candidates.length > 0;
  const selection = useReviewSelection(candidates);
  const rows = selection.rowsFor(fieldErrors, (id) => setFieldErrors(({ [id]: _cleared, ...rest }) => rest));
  // No website means the business is looked up on the web by name and city.
  const lookup = !state.brand.websiteUrl;
  const host = hostOf(state.brand.websiteUrl ?? scan?.match?.sourceUrl ?? scan?.url ?? '');
  const match = lookup ? (scan?.match ?? null) : null;

  function onSubmit() {
    if (!hasResults) return submit({ skipped: true });
    const decisions = selection.buildDecisions();
    if (decisions) submit({ decisions });
  }

  const title = active
    ? lookup ? t('lookingUp', { name: state.brand.name }) : t('reading', { host })
    : hasResults ? t('isThisYou') : lookup ? t('yourBusiness') : t('yourWebsite');
  const description = active
    ? lookup ? t('lookingUpHint') : t('readingHint')
    : hasResults ? (lookup ? t('lookupResultsHint') : t('resultsHint')) : undefined;

  return (
    <StepFrame
      step="review"
      title={title}
      description={description}
      error={formError}
      saving={saving}
      submitLabel={hasResults ? t('looksGood') : undefined}
      submitDisabled={active}
      onSubmit={onSubmit}
      aside={
        hasResults ? (
          <p className="flex gap-3 rounded-xl bg-subtle p-4 text-body text-ink-secondary">
            <Info className="mt-0.5 size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
            <span>{t.rich(lookup ? 'lookupLegend' : 'legend', { b: (chunks) => <b className="font-semibold text-ink">{chunks}</b> })}</span>
          </p>
        ) : undefined
      }
    >
      {startFailed ? (
        <Alert tone="danger">{t('startFailed')}</Alert>
      ) : null}
      {active && !startFailed ? <Reading scan={scan} lookup={lookup} /> : null}
      {hasResults && match ? (
        <Alert tone="info">
          {t('matchFound', { name: match.name, address: match.address ?? t('noAddress') })}
        </Alert>
      ) : null}
      {!active && scan && (failed || candidates.length === 0) ? (
        <Alert tone="info">
          {scan.message ?? (lookup ? t('nothingFoundOnline') : t('noDetails', { host }))}
        </Alert>
      ) : null}
      {!active && scan && !failed && scan.ai.message && scan.ai.status !== 'ok' ? (
        <Alert tone="info">{t('aiPartial', { message: scan.ai.message })}</Alert>
      ) : null}
      {hasResults ? <ReviewCandidates candidates={candidates} rows={rows} brandName={state.brand.name} host={host} /> : null}

      {!active || startFailed ? (
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" className="min-h-touch font-semibold text-accent" loading={starting} onClick={() => startScan(true)}>
            <RefreshCw className="size-5" strokeWidth={2} aria-hidden="true" />
            {lookup ? t('lookAgain') : t('again')}
          </Button>
          {hasResults ? (
            <Button variant="ghost" className="min-h-touch" onClick={() => submit({ skipped: true })}>
              {t('skipAll')}
            </Button>
          ) : null}
        </div>
      ) : null}
    </StepFrame>
  );
}
