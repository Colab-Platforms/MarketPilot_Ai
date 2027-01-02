import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CompetitorsPage } from '@/features/profile/competitors/competitors-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('shell.nav');
  return { title: t('competitors') };
}

export default function Page() {
  return <CompetitorsPage />;
}
