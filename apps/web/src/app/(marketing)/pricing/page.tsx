import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@marketpilot/ui';
import { ClosingBand } from '@/features/marketing/closing-band';
import { CompareTable } from '@/features/marketing/compare-table';
import { pricingQuestions } from '@/features/marketing/content/pricing-page';
import { FaqSection } from '@/features/marketing/faq-section';
import { PageHero } from '@/features/marketing/page-hero';
import { PricingPlanner } from '@/features/marketing/pricing-planner';
import { Marker } from '@/features/marketing/section';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'MarketPilot plans in rupees with GST included. Estimate your month and see the plan that fits.',
};

export default function PricingPage() {
  return (
    <>
      <PageHero
        eyebrow="Pricing"
        title={
          <>
            Social media marketing plans, <Marker>in rupees</Marker>
          </>
        }
        description="Tell us what you post in a month and we’ll show the plan that fits. Every plan includes GST, and you approve every post."
      />
      <PricingPlanner />
      <CompareTable />
      <FaqSection
        id="pricing-faq"
        title="Pricing questions"
        questions={pricingQuestions}
        intro={
          <>
            <p className="text-lead text-ink-secondary">Credits, GST, yearly billing and changing your plan.</p>
            <div className="flex flex-wrap gap-2">
              <Button asChild>
                <Link href="/contact">Talk to us</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link href="/help">Help centre</Link>
              </Button>
            </div>
          </>
        }
      />
      <ClosingBand
        title="Try it with your own shop"
        body="Tell MarketPilot about your business and see your first week of posts planned for you. You approve every one."
        primary={{ href: '/register', label: 'Get started' }}
        secondary={{ href: '/contact', label: 'Talk to us' }}
      />
    </>
  );
}
