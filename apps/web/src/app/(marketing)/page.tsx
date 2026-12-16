import type { Metadata } from 'next';
import { Controls } from '@/features/marketing/controls';
import { Faq } from '@/features/marketing/faq';
import { FinalCta } from '@/features/marketing/final-cta';
import { Hero } from '@/features/marketing/hero';
import { HowItWorks } from '@/features/marketing/how-it-works';
import { Pricing } from '@/features/marketing/pricing';
import { SamplePosts } from '@/features/marketing/sample-posts';

export const metadata: Metadata = {
  title: { absolute: 'MarketPilot | AI social media for local businesses in India' },
  description:
    'MarketPilot plans a week of Instagram and Facebook posts at a time for India’s local businesses, writes them in your brand’s voice, and publishes only after you say yes.',
};

export default function LandingPage() {
  return (
    <>
      <Hero />
      <SamplePosts />
      <HowItWorks />
      <Controls />
      <Pricing />
      <Faq />
      <FinalCta />
    </>
  );
}
