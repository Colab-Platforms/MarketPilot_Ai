import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { StrategyPage } from '@/features/strategy/strategy-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('strategy.page');
  return { title: t('title') };
}

export default function Page() {
  return <StrategyPage />;
}
