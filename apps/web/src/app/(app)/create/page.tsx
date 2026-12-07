import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CreatePage } from '@/features/studio/create-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('shell.nav');
  return { title: t('create') };
}

export default function Page() {
  return <CreatePage />;
}
