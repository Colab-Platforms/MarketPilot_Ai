import type { Metadata } from 'next';
import Link from 'next/link';
import { AudienceTabs } from '@/features/marketing/audience-tabs';
import { Beliefs } from '@/features/marketing/beliefs';
import { ClosingBand } from '@/features/marketing/closing-band';
import { aboutQuestions, facts } from '@/features/marketing/content/about';
import { FaqSection } from '@/features/marketing/faq-section';
import { PageHero } from '@/features/marketing/page-hero';
import { Container, Marker, focusRing } from '@/features/marketing/section';

export const metadata: Metadata = {
  title: 'About',
  description: 'MarketPilot is an AI marketing assistant for small businesses, creators and agencies in India.',
};

export default function AboutPage() {
  return (
    <>
      <PageHero
        eyebrow="About MarketPilot"
        title={
          <>
            Helping India’s local businesses <Marker>grow on social media</Marker>
          </>
        }
        description="MarketPilot is an AI marketing assistant for small businesses, creators and agencies in India. It plans a week of posts at a time, makes them in your brand’s voice and publishes them on Instagram and Facebook, only after you say yes."
      >
        <dl className="m-0 mt-6 grid w-full grid-cols-2 gap-4 border-t border-line pt-6 text-left lg:grid-cols-4">
          {facts.map((fact) => (
            <div key={fact.label} className="flex flex-col-reverse justify-end">
              <dt className="text-body text-ink-secondary">{fact.label}</dt>
              <dd className="m-0 font-display text-stat text-accent">{fact.value}</dd>
            </div>
          ))}
        </dl>
      </PageHero>

      <section aria-labelledby="why-title" className="bg-surface py-16 md:py-24">
        <Container className="flex flex-col gap-8 lg:flex-row lg:gap-16">
          <h2 id="why-title" className="font-display text-section lg:w-1/3 lg:shrink-0">
            Why we built MarketPilot
          </h2>
          <div className="flex max-w-prose flex-col gap-4 text-lead-lg text-ink-secondary">
            <p>
              Most local businesses know they should post more on Instagram and Facebook. Very few have the time, a designer or the budget
              for an agency. So the page goes quiet, and customers who search for you find a shop that looks closed.
            </p>
            <p>
              We built MarketPilot to be the marketing team a small business can’t hire. It learns your products, prices and tone, plans
              each week around the festivals and seasons your customers care about, and writes in English and Hindi.
            </p>
            <p className="font-semibold text-ink">And it never posts without your yes. You run the shop; we’ll handle the posting.</p>
          </div>
        </Container>
      </section>

      <section aria-labelledby="who-title" className="py-16 md:py-24">
        <Container className="flex flex-col gap-6">
          <h2 id="who-title" className="font-display text-section">
            Who MarketPilot is for
          </h2>
          <p className="max-w-prose text-lead text-ink-secondary">
            From a sweet shop in Jaipur to an agency running 30 brands, the work is the same: show up every week with posts people stop
            for. Pick one to see what a week looks like.
          </p>
          <AudienceTabs />
        </Container>
      </section>

      <section aria-labelledby="beliefs-title" className="bg-surface py-16 md:py-24">
        <Container className="flex flex-col gap-8">
          <h2 id="beliefs-title" className="font-display text-section">
            What we believe
          </h2>
          <Beliefs />
        </Container>
      </section>

      <FaqSection
        id="about-faq"
        title="About MarketPilot, in short"
        questions={aboutQuestions}
        intro={
          <p className="text-lead text-ink-secondary">
            Quick answers to what people ask us most. More in the{' '}
            <Link href="/help" className={`rounded-sm font-semibold underline underline-offset-4 ${focusRing}`}>
              Help centre
            </Link>
            .
          </p>
        }
      />
      <ClosingBand
        title="Let your marketing take off"
        body="Set up your shop in a few minutes. MarketPilot plans your week and waits for your yes."
        primary={{ href: '/register', label: 'Get started' }}
        secondary={{ href: '/contact', label: 'Talk to us' }}
      />
    </>
  );
}
