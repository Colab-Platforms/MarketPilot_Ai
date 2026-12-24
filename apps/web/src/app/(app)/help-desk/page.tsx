import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { HelpDesk } from '@/features/support/help-desk';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('support');
  return { title: t('title') };
}

export default function HelpDeskPage() {
  return <HelpDesk />;
}
