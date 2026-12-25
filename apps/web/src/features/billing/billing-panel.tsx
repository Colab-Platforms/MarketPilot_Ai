'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Check, Coins } from 'lucide-react';
import type { BillingSummary, PaidPlanCode, PlanSummary } from '@marketpilot/contracts';
import { Alert, Badge, Button, Skeleton } from '@marketpilot/ui';
import { useAuthStore } from '@/lib/auth-store';
import { useBillingCatalog, useBillingSummary, useCreditHistory } from './billing-api';
import { BillingDetailsForm } from './billing-details-form';
import { CheckoutDialog, type CheckoutTarget } from './checkout-dialog';
import { formatCredits, formatRupees } from './format';
import { InvoiceList } from './invoice-list';
import { planFeatureLines } from './plan-features';

const PAYER_ROLES = new Set(['owner', 'admin']);
const PLAN_RANK: Record<string, number> = { free: 0, starter: 1, growth: 2, enterprise: 3 };

function Balance({ summary }: { summary: BillingSummary }) {
  const t = useTranslations('billing');
  const format = useFormatter();
  const date = format.dateTime(new Date(summary.periodEnd), { day: 'numeric', month: 'short', year: 'numeric' });
  return (
    <div className="flex flex-wrap items-center gap-4">
      <span className="flex size-12 items-center justify-center rounded-md bg-accent-subtle text-accent">
        <Coins className="size-5" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <div className="flex-1">
        <p className="text-metric tabular-nums text-ink">{formatCredits(summary.credits.total)}</p>
        <p className="text-caption text-ink-secondary">{t('credits.left')}</p>
        <p className="text-caption text-ink-secondary">
          {t('credits.fromPlan', { count: formatCredits(summary.credits.plan) })} · {t('credits.fromTopup', { count: formatCredits(summary.credits.topup) })}
        </p>
      </div>
      <div className="flex flex-col items-end gap-1">
        <Badge tone="accent">{t('plan.current')}: {summary.plan.name}</Badge>
        <span className="text-caption text-ink-secondary">
          {summary.plan.code === 'free' ? t('plan.freeRenews', { date }) : t('plan.renews', { date })}
        </span>
      </div>
    </div>
  );
}

function PlanCard({ plan, current, canPay, onChoose }: { plan: PlanSummary; current: PlanSummary; canPay: boolean; onChoose: () => void }) {
  const t = useTranslations('billing');
  const catalog = useBillingCatalog();
  const isCurrent = plan.code === current.code;
  const lower = (PLAN_RANK[plan.code] ?? 0) < (PLAN_RANK[current.code] ?? 0);
  return (
    <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-4">
      <h3 className="text-heading">{plan.name}</h3>
      <p className="flex flex-wrap items-baseline gap-1">
        <span className="text-metric tabular-nums">{plan.pricePaise === null ? t('plans.custom') : formatRupees(plan.pricePaise)}</span>
        {plan.pricePaise ? <span className="text-caption text-ink-secondary">{t('plans.perMonth')}</span> : null}
      </p>
      {plan.pricePaise ? <span className="text-caption text-ink-secondary">{t('plans.plusGst', { percent: catalog.data?.gstPercent ?? 18 })}</span> : null}
      <span className="text-label">{t('plans.creditsPerMonth', { count: plan.entitlements.monthlyCredits })}</span>
      <ul className="flex flex-1 flex-col gap-1">
        {planFeatureLines(plan).map((line) => (
          <li key={line.key} className="flex gap-2 text-body text-ink-secondary">
            <Check className="mt-0.5 size-4 shrink-0 text-success" strokeWidth={2} aria-hidden="true" />
            {'count' in line ? t(`features.${line.key}`, { count: line.count }) : t(`features.${line.key}`)}
          </li>
        ))}
      </ul>
      {plan.code === 'enterprise' ? (
        <Button asChild variant="secondary">
          <Link href="/enterprise">{t('plans.talkToUs')}</Link>
        </Button>
      ) : plan.code === 'free' || isCurrent || lower ? (
        <Button variant="secondary" disabled>
          {isCurrent ? t('plans.yourPlan') : lower ? t('plans.downgrade') : plan.name}
        </Button>
      ) : (
        <Button onClick={onChoose} disabled={!canPay}>
          {t('plans.choose', { name: plan.name })}
        </Button>
      )}
    </div>
  );
}

function History({ enabled }: { enabled: boolean }) {
  const t = useTranslations('billing.history');
  const format = useFormatter();
  const history = useCreditHistory(enabled);
  if (history.isPending) return <Skeleton className="h-24 w-full" />;
  if (!history.data?.length) return <p className="text-caption text-ink-secondary">{t('empty')}</p>;
  return (
    <ul className="flex flex-col divide-y divide-line">
      {history.data.map((entry) => (
        <li key={entry.id} className="flex items-center justify-between gap-3 py-2 text-body">
          <span className="min-w-0 flex-1 truncate">
            {t(entry.kind as 'grant')}
            {entry.feature && t.has(entry.feature as 'chat') ? ` · ${t(entry.feature as 'chat')}` : ''}
          </span>
          <span className="text-caption text-ink-secondary">{format.dateTime(new Date(entry.createdAt), { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })}</span>
          <span className={`w-16 text-right tabular-nums ${entry.delta < 0 ? 'text-ink' : 'text-success'}`}>
            {entry.delta > 0 ? '+' : ''}
            {entry.delta.toLocaleString('en-IN', { maximumFractionDigits: 2 })}
          </span>
        </li>
      ))}
    </ul>
  );
}

// The settings section: balance, plans, top-ups and history. Buying is for owners and admins.
export function BillingPanel() {
  const t = useTranslations('billing');
  const role = useAuthStore((state) => state.context?.role);
  const summary = useBillingSummary();
  const catalog = useBillingCatalog();
  const [target, setTarget] = useState<CheckoutTarget | null>(null);
  const canPay = role !== undefined && PAYER_ROLES.has(role);

  if (summary.isPending || catalog.isPending) return <Skeleton className="h-48 w-full" />;
  if (summary.isError || catalog.isError) {
    return (
      <Alert tone="danger">
        <Button variant="secondary" size="sm" onClick={() => void Promise.all([summary.refetch(), catalog.refetch()])}>
          Retry
        </Button>
      </Alert>
    );
  }

  const choosePlan = (plan: PlanSummary) =>
    setTarget({ choice: { purpose: 'plan', plan: plan.code as PaidPlanCode }, label: t('checkout.plan', { name: plan.name }), basePaise: plan.pricePaise ?? 0 });

  return (
    <div className="flex flex-col gap-6">
      <Balance summary={summary.data} />
      {summary.data.credits.total <= 0 ? <Alert tone="warning">{t('credits.empty')}</Alert> : null}
      <p className="text-caption text-ink-secondary">{t('credits.hint')}</p>

      <section aria-labelledby="plans-title" className="flex flex-col gap-3 border-t border-line pt-5">
        <h3 id="plans-title" className="text-heading">{t('plans.title')}</h3>
        {!canPay ? <p className="text-caption text-ink-secondary">{t('checkout.onlyOwner')}</p> : null}
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {catalog.data.plans.map((plan) => (
            <PlanCard key={plan.code} plan={plan} current={summary.data.plan} canPay={canPay} onChoose={() => choosePlan(plan)} />
          ))}
        </div>
      </section>

      <section aria-labelledby="topup-title" className="flex flex-col gap-3 border-t border-line pt-5">
        <div>
          <h3 id="topup-title" className="text-heading">{t('topup.title')}</h3>
          <p className="text-caption text-ink-secondary">{summary.data.plan.entitlements.canTopUp ? t('topup.description') : t('topup.paidOnly')}</p>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          {catalog.data.topups.map((pack) => (
            <div key={pack.code} className="flex items-center justify-between gap-3 rounded-lg border border-line bg-surface p-4">
              <div>
                <p className="text-label">{t('topup.credits', { count: pack.credits })}</p>
                <p className="text-caption tabular-nums text-ink-secondary">{formatRupees(pack.pricePaise)}</p>
              </div>
              <Button
                variant="secondary"
                disabled={!canPay || !summary.data.plan.entitlements.canTopUp}
                onClick={() =>
                  setTarget({ choice: { purpose: 'topup', pack: pack.code }, label: t('checkout.topup', { count: pack.credits }), basePaise: pack.pricePaise })
                }
              >
                {t('topup.buy')}
              </Button>
            </div>
          ))}
        </div>
      </section>

      <section aria-labelledby="history-title" className="flex flex-col gap-3 border-t border-line pt-5">
        <h3 id="history-title" className="text-heading">{t('history.title')}</h3>
        <History enabled />
      </section>

      {canPay ? (
        <>
          <section aria-labelledby="invoices-title" className="flex flex-col gap-3 border-t border-line pt-5">
            <h3 id="invoices-title" className="text-heading">{t('invoices.title')}</h3>
            <InvoiceList />
          </section>
          <section aria-labelledby="details-title" className="flex flex-col gap-3 border-t border-line pt-5">
            <div>
              <h3 id="details-title" className="text-heading">{t('details.title')}</h3>
              <p className="text-caption text-ink-secondary">{t('details.description')}</p>
            </div>
            <BillingDetailsForm />
          </section>
        </>
      ) : null}

      <CheckoutDialog target={target} onClose={() => setTarget(null)} />
    </div>
  );
}
