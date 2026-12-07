'use client';

import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { Languages } from 'lucide-react';
import { LOCALES, toLocale, type Locale } from '@marketpilot/contracts';
import { Button, cn } from '@marketpilot/ui';
import { setLocaleCookie } from './language-setting';

// For visitors who have no account yet: the choice lives in a cookie, and sign-up copies it onto the account.
export function LocaleSwitcher({ className }: { className?: string }) {
  const t = useTranslations('auth.shell');
  const router = useRouter();
  const active = toLocale(useLocale());
  const other: Locale = LOCALES.find((locale) => locale.value !== active)?.value ?? active;

  function choose() {
    setLocaleCookie(other);
    router.refresh();
  }

  return (
    <Button
      type="button"
      variant="ghost"
      lang={other}
      aria-label={t('languageSwitchAria', { language: LOCALES.find((l) => l.value === other)?.label ?? other })}
      onClick={choose}
      className={cn('min-h-touch gap-2 rounded-full px-4 font-semibold', className)}
    >
      <Languages className="size-4" strokeWidth={2} aria-hidden="true" />
      {t('otherLanguage')}
    </Button>
  );
}
