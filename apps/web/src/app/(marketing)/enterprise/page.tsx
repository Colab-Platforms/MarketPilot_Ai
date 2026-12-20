import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { Card } from '@marketpilot/ui';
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
        <Container className="grid gap-8 py-12 lg:grid-cols-2 lg:gap-16 lg:py-24">
          <div className="flex flex-col gap-4 lg:pt-8">
            <h1 className="font-display text-display font-bold md:text-stat">{t('title')}</h1>
            <p className="max-w-prose text-lead text-ink-secondary">{t('description')}</p>
          </div>
          <Card className="w-full max-w-dialog lg:justify-self-end">
            <EnterpriseForm />
          </Card>
        </Container>
      </main>
    </>
  );
}
