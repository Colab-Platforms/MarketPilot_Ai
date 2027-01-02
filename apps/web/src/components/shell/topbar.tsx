'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { Plus } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { CreditsPill } from '@/features/billing/credits-card';
import { CopilotTrigger } from '@/features/copilot/copilot-trigger';
import { BrandLabel } from '@/features/identity/brand-label';
import { UserMenu } from '@/features/identity/user-menu';
import { ThemeToggle } from '@/components/theme-toggle';
import { LanguageMenu } from './language-menu';
import { isNavActive } from './nav-items';
import { NotificationsMenu } from './notifications-menu';

export function Topbar() {
  const t = useTranslations('shell.topbar');
  // The Create pages are already where this button leads.
  const creating = isNavActive(usePathname(), '/create');
  return (
    <header className="sticky top-0 z-30 flex h-topbar shrink-0 items-center gap-2 border-b border-line bg-surface px-2 md:px-6 lg:px-8">
      <BrandLabel />
      <span className="flex-1" />
      {creating ? null : (
        <Link
          href="/create"
          aria-label={t('createPost')}
          className="hidden h-control-lg items-center gap-2 rounded-lg border border-line-strong bg-surface px-4 text-body font-semibold text-ink transition-colors duration-fast hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent md:inline-flex"
        >
          <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
          <span className="hidden lg:inline">{t('createPost')}</span>
        </Link>
      )}
      <CopilotTrigger />
      <CreditsPill className="hidden md:inline-flex xl:hidden" />
      <LanguageMenu />
      <ThemeToggle className="hidden min-h-touch w-control md:inline-flex" />
      <NotificationsMenu />
      <UserMenu />
    </header>
  );
}
