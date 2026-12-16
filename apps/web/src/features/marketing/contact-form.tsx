'use client';

import { useState, type FormEvent } from 'react';
import { Button } from '@marketpilot/ui';
import { contactChannels } from './contact-config';

const topics = ['Getting started', 'Plans and billing', 'Help with my account', 'Agency or partnership', 'Something else'];

const field =
  'min-h-touch w-full rounded-lg border border-line bg-surface px-3 text-body font-normal focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent';

function composeMessage(data: FormData) {
  const business = String(data.get('business') ?? '');
  return [
    `Topic: ${data.get('topic')}`,
    `Name: ${data.get('name')}`,
    `Mobile: +91 ${data.get('mobile')}`,
    ...(business ? [`Business: ${business}`] : []),
    '',
    String(data.get('message')),
  ].join('\n');
}

// There is no inbox service yet, so the message opens in the visitor's own WhatsApp or mail app.
export function ContactForm() {
  const [opened, setOpened] = useState(false);
  const { whatsapp, email } = contactChannels;
  const available = Boolean(whatsapp || email);
  const app = whatsapp ? 'WhatsApp' : 'your mail app';

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    const text = encodeURIComponent(composeMessage(data));
    window.location.href = whatsapp
      ? `https://wa.me/${whatsapp}?text=${text}`
      : `mailto:${email}?subject=${encodeURIComponent(String(data.get('topic')))}&body=${text}`;
    setOpened(true);
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4 rounded-2xl border border-line bg-surface p-4 md:p-6">
      <label className="flex flex-col gap-1 text-label font-semibold">
        What’s this about?
        <select name="topic" className={field}>
          {topics.map((topic) => (
            <option key={topic}>{topic}</option>
          ))}
        </select>
      </label>
      <div className="grid gap-4 md:grid-cols-2">
        <label className="flex flex-col gap-1 text-label font-semibold">
          Your name
          <input name="name" required autoComplete="name" className={field} />
        </label>
        <label className="flex flex-col gap-1 text-label font-semibold">
          Mobile number (+91)
          <input name="mobile" required inputMode="numeric" pattern="\d{10}" title="10-digit mobile number" autoComplete="tel-national" className={field} />
        </label>
      </div>
      <label className="flex flex-col gap-1 text-label font-semibold">
        Business name (optional)
        <input name="business" autoComplete="organization" className={field} />
      </label>
      <label className="flex flex-col gap-1 text-label font-semibold">
        Your message
        <textarea name="message" required rows={5} placeholder="Tell us a little about what you need" className={`${field} py-3`} />
      </label>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" size="lg" disabled={!available}>
          Send message
        </Button>
        <span role="status" className="text-caption text-ink-tertiary">
          {!available ? 'Messaging is not switched on yet.' : opened ? `Finish sending it in ${app}.` : `Opens in ${app} for you to send.`}
        </span>
      </div>
    </form>
  );
}
