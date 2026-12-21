import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@marketpilot/ui';
import { ClosingBand } from '@/features/marketing/closing-band';
import { pricingQuestions } from '@/features/marketing/content/pricing-page';
import { FaqSection } from '@/features/marketing/faq-section';
import { PageHero } from '@/features/marketing/page-hero';
import { PlanGrid } from '@/features/marketing/pricing';
import { Container, Marker } from '@/features/marketing/section';

export const metadata: Metadata = {
  title: 'Pricing',
  description: 'MarketPilot plans in rupees, before GST. Start free and upgrade when you need more credits.',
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
        description="Start free, then pick the plan that fits. Prices are before GST, and you approve every post."
      />
      <section id="plans" aria-label="Plans" className="scroll-mt-4 pb-16">
        <Container className="flex flex-col gap-4">
          <PlanGrid />
          <p className="text-center text-label text-ink-tertiary">
            Prices are before 18% GST · GST invoice on every bill · Pay by UPI, card or net banking
          </p>
        </Container>
      </section>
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
