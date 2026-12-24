'use client';

import { REOPEN_CONSENT_EVENT } from '@/lib/cookie-consent';

export function CookieSettingsButton({ className }: { className: string }) {
  return (
    <button type="button" className={className} onClick={() => window.dispatchEvent(new Event(REOPEN_CONSENT_EVENT))}>
      Cookie choice
    </button>
  );
}
