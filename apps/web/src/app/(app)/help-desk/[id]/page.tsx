import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { TicketView } from '@/features/support/ticket-view';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('support');
  return { title: t('title') };
}

export default async function TicketPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <TicketView id={id} />;
}
