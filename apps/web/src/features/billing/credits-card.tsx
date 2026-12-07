import Link from 'next/link';
import { Coins } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn } from '@marketpilot/ui';

// Billing (M13) has no balance endpoint yet, so the balance reads zero until it lands.
export const CREDIT_BALANCE = 0;

const topUpClass =
  'flex min-h-touch items-center justify-center whitespace-nowrap rounded-lg bg-accent px-4 text-body font-semibold text-accent-on transition-colors duration-fast ease-standard hover:bg-accent-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-subtle';

function Balance() {
  const t = useTranslations('shell.credits');
  return (
    <span className="flex items-center gap-3">
      <Coins className="size-5 shrink-0 text-ink-secondary" strokeWidth={2} aria-hidden="true" />
      <span className="flex flex-col">
        <span className="text-body text-ink-secondary">{t('left')}</span>
        <span className="font-display text-heading font-bold tabular-nums text-ink">{CREDIT_BALANCE}</span>
      </span>
    </span>
  );
}

// In the sidebar on wide screens.
export function CreditsCard({ className }: { className?: string }) {
  const t = useTranslations('shell.credits');
  return (
    <div className={cn('flex-col gap-3 rounded-xl border border-line bg-subtle p-4', className)}>
      <Balance />
      <Link href="/settings#billing" className={topUpClass}>
        {t('topUpCredits')}
      </Link>
    </div>
  );
}

// On Home on phones, where there is no sidebar.
export function CreditsStrip({ className }: { className?: string }) {
  const t = useTranslations('shell.credits');
  return (
    <div className={cn('flex items-center gap-3 rounded-xl border border-line bg-subtle py-3 pl-4 pr-3', className)}>
      <span className="flex-1">
        <Balance />
      </span>
      <Link href="/settings#billing" className={topUpClass}>
        {t('topUp')}
      </Link>
    </div>
  );
}

// In the top bar while the sidebar is a narrow icon rail.
export function CreditsPill({ className }: { className?: string }) {
  const t = useTranslations('shell.credits');
  return (
    <Link
      href="/settings#billing"
      className={cn(
        'h-control-sm items-center gap-2 rounded-full border border-line bg-surface px-3 text-label text-ink-secondary transition-colors duration-fast ease-standard hover:bg-subtle hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
        className,
      )}
    >
      <Coins className="size-4 text-accent" strokeWidth={1.5} aria-hidden="true" />
      <span className="tabular-nums">{t('count', { count: CREDIT_BALANCE })}</span>
    </Link>
  );
}
