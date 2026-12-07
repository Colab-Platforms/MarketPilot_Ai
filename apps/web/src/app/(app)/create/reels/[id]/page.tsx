import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { ReelProjectPage } from '@/features/reels/reel-project-page';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('create.header');
  return { title: t('reels') };
}

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <ReelProjectPage id={id} />;
}
