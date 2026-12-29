'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { StrategyResponse } from '@marketpilot/contracts';
import { Alert, Button, Card, Skeleton, Spinner } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { IntakeForm } from './intake-form';
import { useBuildStrategy, useReviseStrategy, useStrategy, useStrategyIntake } from './strategy-api';
import { StrategyDocumentView } from './strategy-document';
import { StrategyEditor } from './strategy-editor';

const REVIEW_AFTER_MS = 30 * 24 * 60 * 60_000;

function Loading() {
  const t = useTranslations('strategy.page');
  return (
    <div role="status" aria-live="polite" className="flex flex-col gap-4">
      <span className="sr-only">{t('loading')}</span>
      <Skeleton className="h-tile w-full" />
      <Skeleton className="h-tile w-full" />
    </div>
  );
}

function Builder({ onDone, onCancel }: { onDone: () => void; onCancel?: () => void }) {
  const t = useTranslations('strategy.page');
  const intake = useStrategyIntake(true);
  const build = useBuildStrategy();
  // One key per opened form, so a double click builds once.
  const [idempotencyKey, setKey] = useState(() => crypto.randomUUID());

  if (intake.isPending) return <Loading />;
  if (intake.isError)
    return (
      <Alert tone="danger" title={t('loadFailed')}>
        <Button variant="secondary" size="sm" onClick={() => void intake.refetch()}>
          {t('retry')}
        </Button>
      </Alert>
    );
  return (
    <IntakeForm
      known={intake.data.intake}
      submitting={build.isPending}
      error={build.isError ? (build.error instanceof ApiError ? build.error.message : t('actionFailed')) : null}
      onCancel={onCancel}
      onSubmit={(values) =>
        build.mutate(
          { intake: values, idempotencyKey },
          { onSuccess: onDone, onError: () => setKey(crypto.randomUUID()) },
        )
      }
    />
  );
}

function Content({ data }: { data: StrategyResponse }) {
  const t = useTranslations('strategy.page');
  const [asking, setAsking] = useState(false);
  const revise = useReviseStrategy();
  const { approved, draft, canManage } = data;

  if (!data.available) return <Alert tone="info">{t('unavailable')}</Alert>;
  if (asking) return <Builder onDone={() => setAsking(false)} onCancel={() => setAsking(false)} />;

  if (draft?.status === 'generating')
    return (
      <Card className="flex items-center gap-3" role="status" aria-live="polite">
        <Spinner />
        <p className="text-body">{t('generating')}</p>
      </Card>
    );
  if (!approved && !draft) {
    return canManage ? <Builder onDone={() => undefined} /> : <Alert tone="info">{t('askOwner')}</Alert>;
  }

  const editable = canManage && draft?.status === 'draft' && draft.document ? draft : null;
  const shown = editable ?? approved ?? draft;
  const reviewDue = !draft && approved?.approvedAt && Date.now() - new Date(approved.approvedAt).getTime() > REVIEW_AFTER_MS;

  return (
    <div className="flex flex-col gap-4">
      {draft?.status === 'failed' ? <Alert tone="danger">{draft.message ?? t('actionFailed')}</Alert> : null}
      {editable ? <Alert tone="info">{approved ? t('draftBesideApproved') : t('draftNotice')}</Alert> : null}
      {reviewDue ? <Alert tone="info">{t('reviewDue')}</Alert> : null}
      {revise.isError ? <Alert tone="danger">{t('actionFailed')}</Alert> : null}

      <div className="flex flex-wrap justify-end gap-2">
        {approved ? (
          <Button asChild variant="secondary" className="min-h-touch">
            <Link href="/strategy-document">{t('download')}</Link>
          </Button>
        ) : null}
        {canManage && approved && !editable ? (
          <Button variant="secondary" className="min-h-touch" loading={revise.isPending} onClick={() => revise.mutate()}>
            {t('change')}
          </Button>
        ) : null}
        {canManage ? (
          <Button variant="ghost" className="min-h-touch" onClick={() => setAsking(true)}>
            {t('rebuild')}
          </Button>
        ) : null}
      </div>

      {editable?.document ? (
        <StrategyEditor
          key={`${editable.id}:${editable.revision}`}
          strategy={editable}
          document={editable.document}
          monthlyCredits={data.monthlyCredits}
          reelsIncluded={data.reelsIncluded}
        />
      ) : null}
      {shown ? <StrategyDocumentView strategy={shown} /> : null}
    </div>
  );
}

export function StrategyPage() {
  const t = useTranslations('strategy.page');
  const query = useStrategy();
  return (
    <div className="mx-auto flex w-full max-w-content flex-col gap-6">
      <header className="flex flex-col gap-1">
        <h1 className="font-display text-display font-bold">{t('title')}</h1>
        <p className="text-body text-ink-secondary">{t('description')}</p>
      </header>
      {query.isPending ? (
        <Loading />
      ) : query.isError ? (
        <Alert tone="danger" title={t('loadFailed')}>
          <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
            {t('retry')}
          </Button>
        </Alert>
      ) : (
        <Content data={query.data} />
      )}
    </div>
  );
}
