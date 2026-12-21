'use client';

import Link from 'next/link';
import { Lock, Rocket } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { useBillingSummary } from '@/features/billing/billing-api';

export function LockedCard() {
  const t = useTranslations('leads.locked');
  const summary = useBillingSummary();
  const plan = summary.data?.plan.name;
  return (
    <section aria-labelledby="lead-lock" className="flex flex-col items-start gap-3 rounded-lg border border-line bg-surface p-6">
      <span className="inline-flex items-center gap-2 rounded-full bg-subtle px-3 py-1 text-label text-ink-secondary">
        <Lock className="size-4" strokeWidth={2} aria-hidden="true" />
        {t('badge')}
      </span>
      <h2 id="lead-lock" className="font-display text-title font-bold">
        {t('title')}
      </h2>
      <p className="max-w-[68ch] text-ink-secondary">{t('body')}</p>
      {plan ? <p className="max-w-[68ch] font-semibold">{t('current', { plan })}</p> : null}
      <Link
        href="/settings#billing"
        className="inline-flex h-control items-center gap-2 rounded-md bg-accent px-4 text-label text-accent-on transition-colors duration-fast ease-standard hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      >
        <Rocket className="size-4" strokeWidth={2} aria-hidden="true" />
        {t('cta')}
      </Link>
    </section>
  );
}
