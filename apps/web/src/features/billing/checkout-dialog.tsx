'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Lock } from 'lucide-react';
import { quoteWithGst, type CreateCheckout } from '@marketpilot/contracts';
import { Alert, Button, Dialog } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { useBillingCatalog, useStartCheckout } from './billing-api';
import { openCashfreeCheckout } from './cashfree';
import { formatRupees } from './format';

export interface CheckoutTarget {
  choice: CreateCheckout;
  label: string;
  basePaise: number;
}

// Shows what will be charged, GST included, before anything is sent to the payment page.
export function CheckoutDialog({ target, onClose }: { target: CheckoutTarget | null; onClose: () => void }) {
  const t = useTranslations('billing.checkout');
  const catalog = useBillingCatalog();
  const start = useStartCheckout();
  const { reset } = start;
  const [key, setKey] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [redirecting, setRedirecting] = useState(false);

  useEffect(() => {
    if (!target) return;
    setKey(crypto.randomUUID());
    setError(null);
    setRedirecting(false);
    reset();
  }, [target, reset]);

  const quote = target && catalog.data ? quoteWithGst(target.basePaise, catalog.data.gstPercent) : null;

  async function pay() {
    if (!target) return;
    setError(null);
    try {
      const session = await start.mutateAsync({ choice: target.choice, key });
      setRedirecting(true);
      await openCashfreeCheckout(session.paymentSessionId, session.mode);
    } catch (caught) {
      setRedirecting(false);
      setError(caught instanceof ApiError ? caught.message : t('failed'));
    }
  }

  return (
    <Dialog open={target !== null} onOpenChange={(open) => !open && onClose()} title={t('title')} description={target?.label}>
      {quote ? (
        <dl className="flex flex-col gap-2 rounded-lg border border-line bg-subtle p-4 text-body">
          <div className="flex justify-between">
            <dt className="text-ink-secondary">{t('price')}</dt>
            <dd className="tabular-nums">{formatRupees(quote.basePaise)}</dd>
          </div>
          <div className="flex justify-between">
            <dt className="text-ink-secondary">{t('gst', { percent: quote.gstPercent })}</dt>
            <dd className="tabular-nums">{formatRupees(quote.gstPaise)}</dd>
          </div>
          <div className="flex items-baseline justify-between border-t border-line pt-3">
            <dt className="text-label">{t('total')}</dt>
            <dd className="text-metric tabular-nums">{formatRupees(quote.totalPaise)}</dd>
          </div>
        </dl>
      ) : null}
      <p className="text-caption text-ink-secondary">{t('noRefund')}</p>
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="secondary" onClick={onClose} disabled={redirecting}>
          {t('cancel')}
        </Button>
        <Button onClick={() => void pay()} loading={start.isPending || redirecting} disabled={!quote}>
          {quote ? t('pay', { amount: formatRupees(quote.totalPaise) }) : null}
        </Button>
      </div>
      <p className="flex items-center gap-2 text-caption text-ink-secondary">
        <Lock className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
        {t('secure')}
      </p>
    </Dialog>
  );
}
