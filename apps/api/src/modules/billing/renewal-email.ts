import type { OutgoingEmail } from '@/infra/email';

interface Reminder {
  to: string;
  name: string;
  planName: string;
  endsOn: Date;
  locale: string;
  billingUrl: string;
}

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function renewalEmail({ to, name, planName, endsOn, locale, billingUrl }: Reminder): OutgoingEmail {
  const hindi = locale === 'hi';
  const date = endsOn.toLocaleDateString(hindi ? 'hi-IN' : 'en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' });
  const subject = hindi ? `आपका ${planName} प्लान ${date} को खत्म होगा` : `Your ${planName} plan ends on ${date}`;
  const lines = hindi
    ? [
        `नमस्ते ${name},`,
        `आपका ${planName} प्लान ${date} को खत्म होगा। यह अपने-आप रिन्यू नहीं होता।`,
        `प्लान जारी रखने के लिए यहाँ भुगतान करें: ${billingUrl}`,
        'भुगतान न करने पर खाता Free प्लान पर चला जाएगा और प्लान के बचे क्रेडिट खत्म हो जाएँगे।',
      ]
    : [
        `Hi ${name},`,
        `Your ${planName} plan ends on ${date}. It does not renew automatically.`,
        `To keep it, pay here: ${billingUrl}`,
        'If you do not, your account moves to Free and unused plan credits expire.',
      ];
  const html = lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('');
  return { to, subject, text: lines.join('\n\n'), html };
}
