import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { AnalyticsPage } from '@/features/analytics/analytics-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('shell.nav');
  return { title: t('analytics') };
}

export default async function Page() {
  const t = await getTranslations('shell.comingSoon');
  return (
    <div className="relative">
      <div aria-hidden inert className="pointer-events-none select-none blur-md">
        <AnalyticsPage />
      </div>
      <div className="absolute inset-0 flex items-start justify-center pt-20">
        <div role="status" className="rounded-lg bg-surface px-6 py-4 text-center shadow-lg">
          <p className="text-lg font-semibold">{t('title')}</p>
          <p className="text-sm text-ink-secondary">{t('body')}</p>
        </div>
      </div>
    </div>
  );
}
