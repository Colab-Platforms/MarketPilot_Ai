import type { Metadata } from 'next';
import { terms } from '@/features/marketing/content/terms';
import { LegalPage } from '@/features/marketing/legal-page';

export const metadata: Metadata = {
  title: 'Terms of service',
  description: 'The rules for using MarketPilot.',
};

export default function TermsPage() {
  return <LegalPage document={terms} />;
}
