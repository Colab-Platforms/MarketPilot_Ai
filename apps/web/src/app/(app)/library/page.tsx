import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { LibraryPage } from '@/features/library/library-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('shell.nav');
  return { title: t('library') };
}

export default function Page() {
  return <LibraryPage />;
}
