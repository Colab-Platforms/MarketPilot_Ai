'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';

const linkClass = 'font-semibold text-accent underline underline-offset-2';

export function TermsNotice() {
  const t = useTranslations('auth.termsNotice');
  return (
    <p className="text-center text-caption text-ink-secondary">
      {t.rich('text', {
        terms: (text) => (
          <Link href="/terms" target="_blank" className={linkClass}>
            {text}
          </Link>
        ),
        privacy: (text) => (
          <Link href="/privacy" target="_blank" className={linkClass}>
            {text}
          </Link>
        ),
      })}
    </p>
  );
}
