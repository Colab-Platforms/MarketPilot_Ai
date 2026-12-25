import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { InvoiceView } from '@/features/billing/invoice-view';
import { AuthGate } from '@/features/identity/auth-gate';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('billing.invoices');
  return { title: t('title') };
}

// Outside the app shell, so printing gives the invoice alone.
export default async function InvoicePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return (
    <AuthGate mode="protected">
      <InvoiceView id={id} />
    </AuthGate>
  );
}
