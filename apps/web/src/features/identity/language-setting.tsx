'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { LOCALES, LOCALE_COOKIE, toLocale, type Locale } from '@marketpilot/contracts';
import { SegmentedControl } from '@marketpilot/ui';
import { apiRequest } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';

const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365;

export function setLocaleCookie(locale: Locale): void {
  document.cookie = `${LOCALE_COOKIE}=${locale}; path=/; max-age=${ONE_YEAR_SECONDS}; samesite=lax`;
}

// Applies at once and rolls back if the account could not be updated.
export function useChooseLocale() {
  const router = useRouter();
  const active = toLocale(useLocale());
  const [failed, setFailed] = useState(false);

  async function choose(locale: Locale) {
    const previous = active;
    const apply = (next: Locale) => {
      setLocaleCookie(next);
      useAuthStore.getState().setLocale(next);
      router.refresh();
    };
    setFailed(false);
    apply(locale);
    try {
      await apiRequest('/auth/locale', { method: 'PATCH', body: { locale } });
    } catch {
      apply(previous);
      setFailed(true);
    }
  }

  return { active, choose, failed };
}

export function LanguageSetting() {
  const t = useTranslations('settings.language');
  const { active, choose, failed } = useChooseLocale();

  return (
    <div className="flex flex-col gap-2">
      <SegmentedControl label={t('label')} options={LOCALES} value={active} onChange={(locale) => void choose(locale)} />
      {failed ? (
        <p role="alert" className="text-caption text-danger">
          {t('error')}
        </p>
      ) : null}
    </div>
  );
}
