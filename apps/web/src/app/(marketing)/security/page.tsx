import type { Metadata } from 'next';
import { security } from '@/features/marketing/content/security';
import { LegalPage } from '@/features/marketing/legal-page';

export const metadata: Metadata = {
  title: 'Data and security',
  description: 'How MarketPilot protects your business data and your Instagram and Facebook connection.',
};

export default function SecurityPage() {
  return <LegalPage document={security} />;
}
