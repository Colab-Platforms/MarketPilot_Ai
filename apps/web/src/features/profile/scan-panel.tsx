'use client';

import { useState } from 'react';
import Image from 'next/image';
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
        setApplyError(error instanceof ApiError ? error.message : 'Something went wrong. Try again.');
      },
    });
  }

  const title = brand.websiteUrl ? `Your website: ${hostOf(brand.websiteUrl)}` : 'Fill in your profile from your website';
  const note = active
    ? scan?.stage === 'understanding'
      ? 'Understanding your business. Our AI is drafting your profile from what we read.'
      : scan && scan.pagesDiscovered > 0
        ? `Read ${scan.pagesFetched} of ${scan.pagesDiscovered} pages`
        : 'Opening your website'
    : brand.websiteUrl
      ? 'Read it again any time to pick up new products or details. Nothing changes until you approve it.'
      : 'Add your website and we will find your details, products and social profiles for you.';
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
              <Image src={logoUrl} alt="Your logo" fill unoptimized className="object-contain p-0.5" />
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
                {scan ? 'Read again' : 'Read my website'}
              </Button>
            ) : (
              <Button variant="secondary" className="min-h-touch w-full md:w-auto" onClick={onAddWebsite}>
                Add my website
              </Button>
            )
          ) : null}
        </div>
      </div>

      {showBody ? (
        <div className={cn('flex flex-col gap-4 border-t border-line p-5 md:p-6', hasResults && 'bg-canvas')}>
          {query.isError ? <Alert tone="danger">We could not check your website scan. Refresh to try again.</Alert> : null}
          {start.isError ? (
            <Alert tone="danger">
              {start.error instanceof ApiError ? start.error.message : 'We could not start reading your website.'}
            </Alert>
          ) : null}
          {active ? <Skeleton className="h-control w-full" /> : null}

          {!active && scan && !failed && scan.ai.message && scan.ai.status !== 'ok' ? (
            <Alert tone="info">{scan.ai.message} What we found from your website is still shown below.</Alert>
          ) : null}
          {!active && scan && (failed || (candidates.length === 0 && scan.message)) ? (
            <Alert tone="info">{scan.message ?? 'We could not find details to add.'}</Alert>
          ) : null}

          {hasResults ? (
            <div className="flex flex-col gap-6">
              <div>
                <h3 className="font-display text-title font-bold">We found {candidates.length} things to review</h3>
                <p className="text-body text-ink-secondary">
                  Edit what is close and turn off what is wrong. Only what you keep is added to your profile.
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
                  Not now
                </Button>
                <Button className="min-h-touch" onClick={onApply} loading={apply.isPending}>
                  Add to my profile
                </Button>
              </div>
            </div>
          ) : null}

          {!active && apply.isSuccess && !hasResults ? (
            <Alert tone="success">Added to your profile. You can edit any of it below.</Alert>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}
