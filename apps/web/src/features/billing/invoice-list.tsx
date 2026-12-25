'use client';

import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Alert, Button, Skeleton } from '@marketpilot/ui';
import { formatRupees } from './format';
import { useInvoices } from './invoice-api';

export function InvoiceList() {
  const t = useTranslations('billing.invoices');
  const format = useFormatter();
  const invoices = useInvoices();
  if (invoices.isPending) return <Skeleton className="h-24 w-full" />;
  if (invoices.isError) {
    return (
      <Alert tone="danger" title={t('loadFailed')}>
        <Button variant="secondary" size="sm" onClick={() => void invoices.refetch()}>
          {t('retry')}
        </Button>
      </Alert>
    );
  }
  if (!invoices.data.length) return <p className="text-caption text-ink-secondary">{t('empty')}</p>;
  return (
    <ul className="flex flex-col divide-y divide-line">
      {invoices.data.map((invoice) => (
        <li key={invoice.id} className="flex flex-wrap items-center justify-between gap-3 py-2 text-body">
          <div className="min-w-0 flex-1">
            <p className="truncate">{invoice.description}</p>
            <p className="text-caption text-ink-secondary">
              {invoice.number} · {format.dateTime(new Date(invoice.issuedAt), { day: 'numeric', month: 'short', year: 'numeric' })}
            </p>
          </div>
          <span className="tabular-nums">{formatRupees(invoice.totalPaise)}</span>
          <Button asChild variant="secondary" size="sm">
            <Link href={`/invoice/${invoice.id}`}>{t('view')}</Link>
          </Button>
        </li>
      ))}
    </ul>
  );
}
