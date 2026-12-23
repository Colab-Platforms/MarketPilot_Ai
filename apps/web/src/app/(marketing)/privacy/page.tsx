import type { Metadata } from 'next';
import { privacy } from '@/features/marketing/content/privacy';
import { LegalPage } from '@/features/marketing/legal-page';

export const metadata: Metadata = {
  title: 'Privacy policy',
  description: 'What MarketPilot collects from you and from Meta, why, how long we keep it and how to delete it.',
};

export default function PrivacyPage() {
  return <LegalPage document={privacy} />;
}
