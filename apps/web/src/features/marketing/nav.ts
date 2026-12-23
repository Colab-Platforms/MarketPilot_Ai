export const pageLinks = [
  { href: '/about', label: 'About' },
  { href: '/pricing', label: 'Pricing' },
  { href: '/contact', label: 'Contact' },
  { href: '/help', label: 'Help' },
];

// Targets for the "[[key|label]]" links in the copy. Keys without a page render as plain text.
export const copyLinks: Record<string, string> = {
  about: '/about',
  pricing: '/pricing',
  plans: '/pricing#plans',
  compare: '/pricing#compare',
  credits: '/pricing#estimate',
  pricingFaq: '/pricing#pricing-faq',
  agency: '/pricing#plan-agency',
  contact: '/contact',
  privacy: '/privacy',
  terms: '/terms',
  security: '/security',
  dataDeletion: '/data-deletion',
  help: '/help',
  helpStart: '/help#help-start',
  helpConnect: '/help#help-connect',
  helpBilling: '/help#help-billing',
  home: '/',
  how: '/#how',
  controls: '/#controls',
  faq: '/#faq',
};
