import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { CreatePage } from '@/features/studio/create-page';
import { readCreatePrefill } from '@/features/studio/create-prefill';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('shell.nav');
  return { title: t('create') };
}

interface PageProps {
  searchParams: Promise<{ product?: string | string[]; offer?: string | string[] }>;
}

export default async function Page({ searchParams }: PageProps) {
  return <CreatePage prefill={readCreatePrefill(await searchParams)} />;
}
