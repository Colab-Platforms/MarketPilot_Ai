import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LeadsPage } from '@/features/leads/leads-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('shell.nav');
  return { title: t('leads') };
}

export default function Page() {
  return <LeadsPage />;
}
