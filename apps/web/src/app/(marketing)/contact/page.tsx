import type { Metadata } from 'next';
import Link from 'next/link';
import { ClosingBand } from '@/features/marketing/closing-band';
import { ContactChannels } from '@/features/marketing/contact-channels';
import { ContactForm } from '@/features/marketing/contact-form';
import { PageHero } from '@/features/marketing/page-hero';
import { Container, Marker, focusRing } from '@/features/marketing/section';

export const metadata: Metadata = {
  title: 'Contact',
  description: 'Questions about plans, connecting Instagram and Facebook, or a post that didn’t go out. Talk to MarketPilot.',
};

const nextSteps = [
  { title: 'We read it', body: 'A real person, not a bot. We may ask for a screenshot so we can see what you see.' },
  { title: 'You get a reply', body: 'On WhatsApp or email, in English or Hindi.' },
  { title: 'We stay on it', body: 'If it needs a fix, we tell you what we found and when it will be sorted.' },
];

const commonQuestions = [
  { href: '/help#help-connect', title: 'My posts are not going out', body: 'Usually a disconnected channel, or a post still waiting for your approval.' },
  { href: '/pricing', title: 'How much does MarketPilot cost?', body: 'Plans start at ₹1,499 a month. Prices are before 18% GST, which is added at checkout.' },
  { href: '/help#help-account', title: 'Is my business data safe?', body: 'We never see your password, and nothing is published until you approve it.' },
];

export default function ContactPage() {
  return (
    <>
      <PageHero
        eyebrow="Contact us"
        title={
          <>
            Talk to a real person at <Marker>MarketPilot</Marker>
          </>
        }
        description="Questions about plans, help connecting Instagram and Facebook, or a post that didn’t go out. Write to us in English or Hindi."
      />

      <section aria-labelledby="ways-title" className="pb-16">
        <Container className="flex flex-col gap-6">
          <h2 id="ways-title" className="font-display text-section">
            Ways to reach us
          </h2>
          <ContactChannels />
        </Container>
      </section>

      <section id="message" aria-labelledby="message-title" className="scroll-mt-4 bg-surface py-16 md:py-24">
        <Container className="flex flex-col gap-8 lg:flex-row lg:items-start">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <h2 id="message-title" className="font-display text-section">
              Send us a message
            </h2>
            <p className="text-lead text-ink-secondary">Tell us a little about your business and what you need.</p>
            <ContactForm />
          </div>
          <div className="flex flex-col gap-4 rounded-2xl bg-band p-6 text-tile-white lg:w-1/3">
            <h3 className="font-display text-title font-bold">What happens next</h3>
            <ol className="m-0 flex list-none flex-col gap-4 p-0">
              {nextSteps.map((step, index) => (
                <li key={step.title} className="flex gap-3">
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-glass text-label font-bold">{index + 1}</span>
                  <span className="flex flex-col text-body">
                    <b>{step.title}</b>
                    {step.body}
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </Container>
      </section>

      <section aria-labelledby="before-title" className="py-16 md:py-24">
        <Container className="flex flex-col gap-6">
          <h2 id="before-title" className="font-display text-section">
            Before you write to us
          </h2>
          <div className="grid gap-4 md:grid-cols-3">
            {commonQuestions.map((item) => (
              <Link key={item.href} href={item.href} className={`flex flex-col gap-2 rounded-xl border border-line bg-surface p-6 ${focusRing}`}>
                <b className="text-heading">{item.title}</b>
                <span className="text-body text-ink-secondary">{item.body}</span>
              </Link>
            ))}
          </div>
        </Container>
      </section>
      <ClosingBand
        title="Rather see it for yourself?"
        body="Set up your shop in a few minutes and see your first week of posts planned for you. Nothing goes live without your yes."
        primary={{ href: '/register', label: 'Get started' }}
        secondary={{ href: '/pricing', label: 'See pricing' }}
      />
    </>
  );
}
