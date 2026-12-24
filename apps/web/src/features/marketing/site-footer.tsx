import Link from 'next/link';
import { env } from '@/lib/env';
import { CookieSettingsButton } from './cookie-settings-button';
import { Logo } from './logo';
import { Container, focusRing } from './section';

const columns = [
  {
    heading: 'Product',
    links: [
      { href: '/#how', label: 'How it works' },
      { href: '/#controls', label: 'Your controls' },
      { href: '/pricing', label: 'Pricing' },
      { href: '/#faq', label: 'Questions' },
    ],
  },
  {
    heading: 'Resources',
    links: [
      { href: '/help', label: 'Help centre' },
      { href: '/help#help-start', label: 'Getting started' },
      { href: '/help#help-connect', label: 'Instagram and Facebook' },
      { href: '/help#help-billing', label: 'Credits and billing' },
    ],
  },
  {
    heading: 'Company',
    links: [
      { href: '/about', label: 'About us' },
      { href: '/pricing#plan-agency', label: 'For agencies' },
      { href: '/contact', label: 'Contact' },
    ],
  },
  {
    heading: 'Legal',
    links: [
      { href: '/privacy', label: 'Privacy policy' },
      { href: '/terms', label: 'Terms of service' },
      { href: '/security', label: 'Data and security' },
      { href: '/data-deletion', label: 'Data deletion' },
    ],
  },
];

const payments = ['UPI', 'Cards', 'Net banking'];

export function SiteFooter() {
  return (
    <footer className="bg-canvas">
      <Container className="flex flex-col gap-12 pb-2 pt-16">
        <div className="flex flex-col justify-between gap-12 md:flex-row">
          <div className="flex max-w-form flex-col gap-4">
            <Link href="/" aria-label="MarketPilot home" className={`self-start rounded-sm ${focusRing}`}>
              <Logo />
            </Link>
            <p className="text-body text-ink-secondary">
              Marketing that takes off while you run the shop. Made in India, for India&apos;s local businesses.
            </p>
          </div>
          <div className="grid grid-cols-2 gap-x-6 gap-y-8 md:grid-cols-4 md:gap-x-12">
            {columns.map((column) => (
              <nav key={column.heading} aria-label={column.heading} className="flex flex-col gap-3">
                <p className="text-caption font-bold uppercase tracking-widest text-ink-tertiary">{column.heading}</p>
                {column.links.map((link) => (
                  <Link
                    key={link.label}
                    href={link.href}
                    className={`self-start rounded-sm text-body text-ink-secondary transition-colors duration-fast ease-standard hover:text-ink ${focusRing}`}
                  >
                    {link.label}
                  </Link>
                ))}
                {column.heading === 'Legal' && env.metaPixelId ? (
                  <CookieSettingsButton
                    className={`self-start rounded-sm text-body text-ink-secondary transition-colors duration-fast ease-standard hover:text-ink ${focusRing}`}
                  />
                ) : null}
              </nav>
            ))}
          </div>
        </div>
        <div className="flex flex-col items-start justify-between gap-4 border-t border-line py-5 text-label text-ink-tertiary md:flex-row md:items-center">
          <span>© 2026 MarketPilot. Concept preview: every shop, post and number on this page is a sample.</span>
          <span className="flex flex-wrap items-center gap-2">
            Pay with
            {payments.map((method) => (
              <span key={method} className="rounded-sm border border-line px-2 py-1 font-semibold text-ink-secondary">
                {method}
              </span>
            ))}
            <span className="basis-full md:ml-1 md:basis-auto">Prices plus 18% GST</span>
          </span>
        </div>
      </Container>
    </footer>
  );
}
