'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Send } from 'lucide-react';
import { cn } from '@marketpilot/ui';
import { CreditsCard } from '@/features/billing/credits-card';
import { useProfile } from '@/features/profile/profile-api';
import { navGroups, secondaryNav } from './nav-items';
import { navFocusRing, SidebarGroupItem, SidebarLink } from './sidebar-nav';

// How complete the brand profile is, shown beside its menu item.
function useProfilePercent(): string | undefined {
  const profile = useProfile();
  const completeness = profile.data?.completeness;
  if (!completeness || completeness.total === 0) return undefined;
  return `${Math.round((completeness.filled / completeness.total) * 100)}%`;
}

// A 64 px icon rail between tablet and 1280 px, the full rail above (DESIGN.md section 5).
export function Sidebar() {
  const t = useTranslations('shell.nav');
  const profilePercent = useProfilePercent();

  return (
    <aside className="sticky top-0 hidden h-screen w-rail shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-surface px-3 pb-6 pt-5 md:flex xl:w-sidebar">
      <Link href="/home" className={cn('flex min-h-touch items-center justify-center gap-3 rounded-lg xl:justify-start xl:px-2', navFocusRing)}>
        <span className="flex size-8 shrink-0 items-center justify-center rounded-md bg-highlight text-highlight-on">
          <Send className="size-4" strokeWidth={2.2} aria-hidden="true" />
        </span>
        <span className="sr-only font-display text-title font-bold text-ink xl:not-sr-only">MarketPilot</span>
      </Link>

      {navGroups.map((group) => (
        <nav key={group.label} aria-label={t(group.label)} className="flex flex-col gap-1">
          <p className="hidden px-3 pb-1 text-caption font-semibold uppercase tracking-wide text-ink-tertiary xl:block">
            {t(group.label)}
          </p>
          {group.items.map((item) =>
            'children' in item ? (
              <SidebarGroupItem key={item.label} item={item} />
            ) : (
              <SidebarLink key={item.href} item={item} pill={item.href === '/brand' ? profilePercent : undefined} />
            ),
          )}
        </nav>
      ))}

      <div className="mt-auto flex flex-col gap-2">
        <CreditsCard className="hidden xl:flex" />
        <nav aria-label={t('secondary')} className="flex flex-col gap-1">
          {secondaryNav.map((item) => (
            <SidebarLink key={item.href} item={item} />
          ))}
        </nav>
      </div>
    </aside>
  );
}
