'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { GST_STATES, billingDetailsSchema, type BillingDetails } from '@marketpilot/contracts';
import { Alert, Button, Field, Input, Select, Skeleton } from '@marketpilot/ui';
import { useBillingDetails, useSaveBillingDetails } from './invoice-api';

type Draft = Record<keyof BillingDetails, string>;

const EMPTY: Draft = { legalName: '', gstin: '', addressLine: '', city: '', pincode: '', stateCode: '' };

function DetailsFields({ initial }: { initial: Draft }) {
  const t = useTranslations('billing.details');
  const save = useSaveBillingDetails();
  const [draft, setDraft] = useState(initial);
  const [tried, setTried] = useState(false);
  const parsed = billingDetailsSchema.safeParse(draft);
  const invalid = (name: keyof Draft) =>
    tried && !parsed.success && parsed.error.issues.some((issue) => issue.path[0] === name);
  const set = (name: keyof Draft) => (event: { target: { value: string } }) => {
    save.reset();
    setDraft((current) => ({ ...current, [name]: event.target.value }));
  };

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    setTried(true);
    if (parsed.success) save.mutate(parsed.data);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-4 sm:grid-cols-2">
      <Field label={t('legalName')} error={invalid('legalName') ? t('errors.legalName') : undefined}>
        <Input value={draft.legalName} onChange={set('legalName')} maxLength={160} autoComplete="organization" />
      </Field>
      <Field label={t('gstin')} helper={t('gstinHelper')} error={invalid('gstin') ? t('errors.gstin') : undefined}>
        <Input value={draft.gstin} onChange={set('gstin')} maxLength={15} />
      </Field>
      <Field label={t('address')} className="sm:col-span-2" error={invalid('addressLine') ? t('errors.address') : undefined}>
        <Input value={draft.addressLine} onChange={set('addressLine')} maxLength={200} autoComplete="street-address" />
      </Field>
      <Field label={t('city')} error={invalid('city') ? t('errors.city') : undefined}>
        <Input value={draft.city} onChange={set('city')} maxLength={80} autoComplete="address-level2" />
      </Field>
      <Field label={t('pincode')} error={invalid('pincode') ? t('errors.pincode') : undefined}>
        <Input value={draft.pincode} onChange={set('pincode')} maxLength={6} inputMode="numeric" autoComplete="postal-code" />
      </Field>
      <Field label={t('state')} error={invalid('stateCode') ? t('errors.state') : undefined}>
        <Select value={draft.stateCode} onChange={set('stateCode')}>
          <option value="">{t('chooseState')}</option>
          {Object.entries(GST_STATES)
            .sort(([, a], [, b]) => a.localeCompare(b))
            .map(([code, name]) => (
              <option key={code} value={code}>
                {name}
              </option>
            ))}
        </Select>
      </Field>
      <div className="flex flex-col gap-2 sm:col-span-2">
        {save.isError ? <Alert tone="danger">{t('failed')}</Alert> : null}
        {save.isSuccess ? <Alert tone="success">{t('saved')}</Alert> : null}
        <div>
          <Button type="submit" variant="secondary" loading={save.isPending}>
            {t('save')}
          </Button>
        </div>
      </div>
    </form>
  );
}

export function BillingDetailsForm() {
  const t = useTranslations('billing.details');
  const details = useBillingDetails();
  if (details.isPending) return <Skeleton className="h-24 w-full" />;
  if (details.isError) {
    return (
      <Alert tone="danger" title={t('loadFailed')}>
        <Button variant="secondary" size="sm" onClick={() => void details.refetch()}>
          {t('retry')}
        </Button>
      </Alert>
    );
  }
  return <DetailsFields initial={details.data ?? EMPTY} />;
}
