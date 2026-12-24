const KEY = 'mp-cookie-consent';
export const REOPEN_CONSENT_EVENT = 'mp:cookie-settings';

export type Consent = 'accepted' | 'rejected';

export function readConsent(): Consent | null {
  try {
    const value = window.localStorage.getItem(KEY);
    return value === 'accepted' || value === 'rejected' ? value : null;
  } catch {
    return null;
  }
}

export function saveConsent(value: Consent): void {
  try {
    window.localStorage.setItem(KEY, value);
  } catch {
    // Storage blocked: the choice lasts for this page view only.
  }
}
