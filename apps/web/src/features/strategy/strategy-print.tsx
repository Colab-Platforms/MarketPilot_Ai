'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Alert, Button, Skeleton } from '@marketpilot/ui';
import { useAuthStore } from '@/lib/auth-store';
import { useLightTheme } from '@/lib/use-light-theme';
import { useStrategy } from './strategy-api';
import { StrategyDocumentView } from './strategy-document';

export function StrategyPrint() {
  const t = useTranslations('strategy.page');
  const query = useStrategy();
  const brandName = useAuthStore((state) => state.context?.workspace.name);
  useLightTheme();
  const approved = query.data?.approved ?? null;

  return (
    <main className="mx-auto flex w-full max-w-content flex-col gap-4 px-4 py-8 print:p-0">
      <div className="flex flex-wrap justify-between gap-2 print:hidden">
        <Button asChild variant="secondary">
          <Link href="/strategy">{t('back')}</Link>
        </Button>
        <Button onClick={() => window.print()} disabled={!approved}>
          {t('savePdf')}
        </Button>
      </div>
      {query.isPending ? (
        <Skeleton className="h-tile w-full" />
      ) : query.isError ? (
        <Alert tone="danger" title={t('loadFailed')}>
          <Button variant="secondary" size="sm" onClick={() => void query.refetch()}>
            {t('retry')}
          </Button>
        </Alert>
      ) : approved ? (
        <>
          <header className="flex flex-col gap-1">
            <h1 className="font-display text-display font-bold">{t('title')}</h1>
            <p className="text-body text-ink-secondary">{brandName}</p>
          </header>
          <StrategyDocumentView strategy={approved} />
        </>
      ) : (
        <Alert tone="info">{t('notApproved')}</Alert>
      )}
    </main>
  );
}
