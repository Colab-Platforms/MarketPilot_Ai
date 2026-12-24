import type { OutgoingEmail } from '@/infra/email';

export function verificationEmail(to: string, name: string, code: string, ttlMinutes: number): OutgoingEmail {
  const subject = `${code} is your MarketPilot verification code`;
  const text = [
    `Hi ${name},`,
    '',
    `Your MarketPilot verification code is ${code}.`,
    `It expires in ${ttlMinutes} minutes. If you did not create an account, ignore this email.`,
  ].join('\n');
  // Email clients ignore stylesheets and design tokens, so styles are inline.
  const html = `<div style="font-family:Arial,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#1a1a1a">
<p>Hi ${escapeHtml(name)},</p>
<p>Your MarketPilot verification code is:</p>
<p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:16px 0">${code}</p>
<p style="color:#555">It expires in ${ttlMinutes} minutes. If you did not create an account, ignore this email.</p>
</div>`;
  return { to, subject, text, html };
}

export function passwordResetEmail(to: string, name: string, code: string, ttlMinutes: number): OutgoingEmail {
  const subject = `${code} is your MarketPilot password reset code`;
  const ignore = 'If you did not ask to reset your password, ignore this email. Your password stays as it is.';
  const text = [`Hi ${name},`, '', `Your password reset code is ${code}.`, `It expires in ${ttlMinutes} minutes. ${ignore}`].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#1a1a1a">
<p>Hi ${escapeHtml(name)},</p>
<p>Your MarketPilot password reset code is:</p>
<p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:16px 0">${code}</p>
<p style="color:#555">It expires in ${ttlMinutes} minutes. ${ignore}</p>
</div>`;
  return { to, subject, text, html };
}

export function accountDeletionEmail(to: string, name: string, code: string, ttlMinutes: number): OutgoingEmail {
  const subject = `${code} is your MarketPilot account deletion code`;
  const warning = 'Entering it permanently deletes your account and everything in it. If you did not ask for this, ignore this email and change your password.';
  const text = [`Hi ${name},`, '', `Your account deletion code is ${code}.`, `It expires in ${ttlMinutes} minutes. ${warning}`].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#1a1a1a">
<p>Hi ${escapeHtml(name)},</p>
<p>Your MarketPilot account deletion code is:</p>
<p style="font-size:32px;font-weight:700;letter-spacing:8px;margin:16px 0">${code}</p>
<p style="color:#555">It expires in ${ttlMinutes} minutes. ${warning}</p>
</div>`;
  return { to, subject, text, html };
}

export function accountRestoredEmail(to: string, name: string): OutgoingEmail {
  const subject = 'Your MarketPilot account has been restored';
  const line = 'You signed in, so your account is no longer scheduled for deletion. If this was not you, change your password now.';
  const text = [`Hi ${name},`, '', line].join('\n');
  const html = `<div style="font-family:Arial,sans-serif;max-width:420px;margin:0 auto;padding:24px;color:#1a1a1a">
<p>Hi ${escapeHtml(name)},</p>
<p>${line}</p>
</div>`;
  return { to, subject, text, html };
}

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
}
