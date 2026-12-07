'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Send } from 'lucide-react';
import { cn } from '@marketpilot/ui';
import { CreditsCard } from '@/features/billing/credits-card';
import { useProfile } from '@/features/profile/profile-api';
import { isNavActive, navGroups, secondaryNav, type NavItem } from './nav-items';

const focusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface';

function NavLink({ item, active, pill }: { item: NavItem; active: boolean; pill?: string }) {
  const t = useTranslations('shell.nav');
  const Icon = item.icon;
  const label = t(item.label);
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      title={label}
      className={cn(
        'flex min-h-touch items-center justify-center gap-3 rounded-lg transition-colors duration-fast ease-standard xl:justify-start xl:px-3',
        focusRing,
        active ? 'bg-accent-subtle font-semibold text-accent' : 'font-medium text-ink-secondary hover:bg-subtle hover:text-ink',
      )}
    >
      <Icon className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span className="sr-only text-lead leading-6 xl:not-sr-only xl:flex-1 xl:truncate xl:whitespace-nowrap">{label}</span>
      {pill ? (
        <span className="hidden h-6 items-center rounded-full bg-subtle px-2 text-caption font-semibold tabular-nums text-ink-secondary xl:inline-flex">
          {pill}
        </span>
      ) : null}
    </Link>
  );
}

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
  const pathname = usePathname();
  const profilePercent = useProfilePercent();

  return (
    <aside className="sticky top-0 hidden h-screen w-rail shrink-0 flex-col gap-6 overflow-y-auto border-r border-line bg-surface px-3 pb-6 pt-5 md:flex xl:w-sidebar">
      <Link href="/home" className={cn('flex min-h-touch items-center justify-center gap-3 rounded-lg xl:justify-start xl:px-2', focusRing)}>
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
          {group.items.map((item) => (
            <NavLink
              key={item.href}
              item={item}
              active={isNavActive(pathname, item.href)}
              pill={item.href === '/brand' ? profilePercent : undefined}
            />
          ))}
        </nav>
      ))}

      <div className="mt-auto flex flex-col gap-2">
        <CreditsCard className="hidden xl:flex" />
        <nav aria-label={t('secondary')} className="flex flex-col gap-1">
          {secondaryNav.map((item) => (
            <NavLink key={item.href} item={item} active={isNavActive(pathname, item.href)} />
          ))}
        </nav>
      </div>
    </aside>
  );
}
