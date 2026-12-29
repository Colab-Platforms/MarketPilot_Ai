'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Alert, Button, Skeleton } from '@marketpilot/ui';
import { useLightTheme } from '@/lib/use-light-theme';
import { useInvoice } from './invoice-api';
import { InvoiceDocument } from './invoice-document';

export function InvoiceView({ id }: { id: string }) {
  const t = useTranslations('billing.invoices');
  const invoice = useInvoice(id);
  useLightTheme();

  return (
    <main className="mx-auto flex w-full max-w-content flex-col gap-4 px-4 py-8 print:p-0">
      <div className="flex flex-wrap justify-between gap-2 print:hidden">
        <Button asChild variant="secondary">
          <Link href="/settings#billing">{t('back')}</Link>
        </Button>
        <Button onClick={() => window.print()} disabled={!invoice.data}>
          {t('download')}
        </Button>
      </div>
      {invoice.isPending ? (
        <Skeleton className="h-24 w-full" />
      ) : invoice.isError ? (
        <Alert tone="danger" title={t('loadFailed')}>
          <Button variant="secondary" size="sm" onClick={() => void invoice.refetch()}>
            {t('retry')}
          </Button>
        </Alert>
      ) : (
        <InvoiceDocument invoice={invoice.data} />
      )}
    </main>
  );
}
