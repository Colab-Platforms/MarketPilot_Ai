import type { Metadata } from 'next';
import { ClosingBand } from '@/features/marketing/closing-band';
import { HelpCentre } from '@/features/marketing/help-centre';

export const metadata: Metadata = {
  title: 'Help centre',
  description: 'Answers about setting up MarketPilot, connecting Instagram and Facebook, making posts, plans and your data.',
};

export default function HelpPage() {
  return (
    <>
      <HelpCentre />
      <ClosingBand
        title="Still stuck? Talk to a real person"
        body="Write to us in English or Hindi. Send a screenshot and we’ll sort it out with you."
        primary={{ href: '/contact', label: 'Contact us' }}
        secondary={{ href: '/pricing', label: 'See pricing' }}
      />
    </>
  );
}
