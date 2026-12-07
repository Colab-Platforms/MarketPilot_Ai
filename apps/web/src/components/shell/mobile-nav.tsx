'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { cn } from '@marketpilot/ui';
import { isNavActive, mobileNav } from './nav-items';

// The sidebar is hidden below the tablet width, so the main destinations live here.
export function MobileNav() {
  const t = useTranslations('shell.nav');
  const pathname = usePathname();
  return (
    <nav
      aria-label={t('main')}
      className="fixed inset-x-0 bottom-0 z-20 grid grid-cols-5 border-t border-line bg-surface px-1 pb-3 pt-1 md:hidden"
    >
      {mobileNav.map((item) => {
        const active = isNavActive(pathname, item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={active ? 'page' : undefined}
            className={cn(
              'flex min-h-touch min-w-0 flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-caption focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              active ? 'font-semibold text-accent' : 'font-medium text-ink-tertiary',
            )}
          >
            <Icon className="size-6" strokeWidth={2} aria-hidden="true" />
            <span className="truncate">{t(item.shortLabel ?? item.label)}</span>
          </Link>
        );
      })}
    </nav>
  );
}
