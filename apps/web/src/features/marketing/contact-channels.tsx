import { Mail, MessageCircle, Phone } from 'lucide-react';
import { Button } from '@marketpilot/ui';
import { contactChannels } from './contact-config';

const channels = [
  {
    name: 'WhatsApp',
    icon: MessageCircle,
    body: 'The quickest way to reach us. Send a message, a screenshot or a voice note, in English or Hindi.',
    value: contactChannels.whatsapp && `+${contactChannels.whatsapp}`,
    href: `https://wa.me/${contactChannels.whatsapp}`,
    cta: 'Chat on WhatsApp',
  },
  {
    name: 'Email',
    icon: Mail,
    body: 'For billing questions, GST invoices and anything you want in writing.',
    value: contactChannels.email,
    href: `mailto:${contactChannels.email}`,
    cta: 'Write to us',
  },
  {
    name: 'Call us',
    icon: Phone,
    body: 'Prefer to talk it through? Call and we will walk you through setup, step by step.',
    value: contactChannels.phone,
    href: `tel:${contactChannels.phone}`,
    cta: 'Call now',
  },
];

export function ContactChannels() {
  return (
    <div className="grid gap-4 md:grid-cols-3">
      {channels.map(({ name, icon: Icon, body, value, href, cta }) => (
        <div key={name} className="flex flex-col items-start gap-3 rounded-2xl border border-line bg-surface p-6">
          <span className="flex size-12 items-center justify-center rounded-md bg-highlight-subtle text-highlight-text">
            <Icon className="size-5" strokeWidth={2} aria-hidden="true" />
          </span>
          <h3 className="font-display text-title font-bold">{name}</h3>
          <p className="flex-1 text-body text-ink-secondary">{body}</p>
          <span className="text-body font-semibold">{value || 'Coming soon'}</span>
          {value ? (
            <Button asChild className="w-full">
              <a href={href}>{cta}</a>
            </Button>
          ) : (
            <Button className="w-full" disabled>
              {cta}
            </Button>
          )}
        </div>
      ))}
    </div>
  );
}
