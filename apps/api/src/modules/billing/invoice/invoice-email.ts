import type { OutgoingEmail } from '@/infra/email';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function invoiceEmail(input: { to: string; name: string; number: string; url: string }): OutgoingEmail {
  const lines = [
    `Hi ${input.name},`,
    `Thank you for your payment. Your invoice ${input.number} is ready: ${input.url}`,
    'Sign in to view it and save it as a PDF.',
  ];
  return {
    to: input.to,
    subject: `Your MarketPilot invoice ${input.number}`,
    text: lines.join('\n\n'),
    html: lines.map((line) => `<p>${escapeHtml(line)}</p>`).join(''),
  };
}
