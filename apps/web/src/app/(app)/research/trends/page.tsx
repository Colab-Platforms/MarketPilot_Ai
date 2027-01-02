import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { TrendingUp } from 'lucide-react';
import { Card } from '@marketpilot/ui';
import { PageHeader } from '@/components/page-header';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('shell.nav');
  return { title: t('trends') };
}

export default async function Page() {
  const t = await getTranslations('shell.pages.trends');
  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-6">
      <PageHeader size="large" title={t('title')} description={t('description')} />
      <Card className="flex flex-col items-center gap-3 py-12 text-center">
        <TrendingUp className="size-6 text-ink-tertiary" strokeWidth={1.5} aria-hidden="true" />
        <h2 className="font-display text-heading font-bold">{t('soonTitle')}</h2>
        <p className="max-w-prose text-body text-ink-secondary">{t('soonBody')}</p>
      </Card>
    </div>
  );
}
