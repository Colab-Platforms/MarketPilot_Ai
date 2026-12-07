import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ReelsPage } from '@/features/reels/reels-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('create.header');
  return { title: t('reels') };
}

export default function Page() {
  return <ReelsPage />;
}
