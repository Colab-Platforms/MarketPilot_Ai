import type { OutgoingEmail } from '@/infra/email';

const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

function compose(to: string, subject: string, lines: string[]): OutgoingEmail {
  const html = `<div style="font-family:Arial,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#1a1a1a">${lines.map((line) => `<p>${escapeHtml(line)}</p>`).join('')}</div>`;
  return { to, subject, text: lines.join('\n\n'), html };
}

export function deletionScheduledEmail(to: string, name: string, removedOn: Date): OutgoingEmail {
  const date = removedOn.toLocaleDateString('en-IN', { dateStyle: 'long', timeZone: 'Asia/Kolkata' });
  return compose(to, `Your MarketPilot account will be deleted on ${date}`, [
    `Hi ${name},`,
    `Your MarketPilot account is closed and will be permanently deleted on ${date}. Nothing will be published in the meantime.`,
    'To keep it, sign in before that date and it is restored. If you did not ask for this, sign in and change your password.',
  ]);
}

export function accountDeletedEmail(to: string, name: string): OutgoingEmail {
  return compose(to, 'Your MarketPilot account has been deleted', [
    `Hi ${name},`,
    'Your MarketPilot account and the content in it have been permanently deleted. Uploaded files are removed from storage as well.',
    'We keep payment records for as long as tax law requires. Posts already live on Instagram or Facebook stay there until you delete them on Meta.',
  ]);
}
