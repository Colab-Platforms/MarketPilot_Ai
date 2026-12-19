import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { EnterpriseForm } from '@/features/billing/enterprise-form';
import { Container } from '@/features/marketing/section';
import { SiteHeader } from '@/features/marketing/site-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('billing.enterprise');
  return { title: t('title') };
}

export default async function EnterprisePage() {
  const t = await getTranslations('billing.enterprise');
  return (
    <>
      <SiteHeader />
      <main>
        <Container className="flex max-w-form flex-col gap-6 py-12">
          <h1 className="font-display text-section">{t('title')}</h1>
          <p className="text-lead text-ink-secondary">{t('description')}</p>
          <EnterpriseForm />
        </Container>
      </main>
    </>
  );
}
