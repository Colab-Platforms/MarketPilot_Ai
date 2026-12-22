'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { CheckCircle2, Clock, XCircle } from 'lucide-react';
import { Alert, Button, Dialog, Spinner } from '@marketpilot/ui';
import { useOrderResult } from './billing-api';

// Where Cashfree sends the browser back. The page never trusts the address: it asks the API for the order.
export function ReturnStatus() {
  const t = useTranslations('billing.return');
  const orderId = useSearchParams().get('order_id');
  const result = useOrderResult(orderId);
  const [celebrating, setCelebrating] = useState(true);

  let body: React.ReactNode;
  if (!orderId) {
    body = <Alert tone="info" title={t('missing')} />;
  } else if (result.isPending) {
    body = (
      <p className="flex items-center gap-3 text-body" role="status">
        <Spinner /> {t('checking')}
      </p>
    );
  } else if (result.isError) {
    body = <Alert tone="danger" title={t('failed')}>{t('failedBody')}</Alert>;
  } else if (result.data.status === 'paid') {
    body = (
      <div className="flex flex-col items-start gap-2" role="status">
        <CheckCircle2 className="size-8 text-success" strokeWidth={1.5} aria-hidden="true" />
        <h2 className="text-heading">{t('paid')}</h2>
        <p className="text-body text-ink-secondary">{t('paidBody')}</p>
      </div>
    );
  } else if (result.data.status === 'created') {
    body = (
      <div className="flex flex-col items-start gap-2" role="status">
        <Clock className="size-8 text-warning" strokeWidth={1.5} aria-hidden="true" />
        <h2 className="text-heading">{t('pending')}</h2>
        <p className="text-body text-ink-secondary">{t('pendingBody')}</p>
      </div>
    );
  } else {
    body = (
      <div className="flex flex-col items-start gap-2" role="alert">
        <XCircle className="size-8 text-danger" strokeWidth={1.5} aria-hidden="true" />
        <h2 className="text-heading">{t('failed')}</h2>
        <p className="text-body text-ink-secondary">{t('failedBody')}</p>
      </div>
    );
  }

  const isPaid = result.data?.status === 'paid';

  return (
    <div className="flex flex-col gap-6 rounded-lg border border-line bg-surface p-6">
      <Dialog open={isPaid && celebrating} onOpenChange={setCelebrating} title={t('congratsTitle')} description={t('congratsBody')}>
        <div className="flex flex-col items-center gap-4">
          <CheckCircle2 className="size-8 text-success" strokeWidth={1.5} aria-hidden="true" />
          <Button asChild>
            <Link href="/">{t('congratsCta')}</Link>
          </Button>
        </div>
      </Dialog>
      {body}
      <Button asChild variant="secondary" className="self-start">
        <Link href="/settings#billing">{t('back')}</Link>
      </Button>
    </div>
  );
}
