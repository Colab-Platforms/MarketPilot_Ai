import { Suspense } from 'react';
import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/page-header';
import { ReturnStatus } from '@/features/billing/return-status';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('billing.return');
  return { title: t('paid') };
}

export default async function BillingReturnPage() {
  const t = await getTranslations('settings');
  return (
    <div className="mx-auto w-full max-w-content">
      <PageHeader title={t('billing.title')} description={t('billing.description')} />
      <Suspense>
        <ReturnStatus />
      </Suspense>
    </div>
  );
}
