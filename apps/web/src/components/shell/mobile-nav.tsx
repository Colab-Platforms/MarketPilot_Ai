'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { LayoutGrid, Plus } from 'lucide-react';
import { cn } from '@marketpilot/ui';
import { MobileMore } from './mobile-more';
import { isNavActive, mobileTabs } from './nav-items';

const tab =
  'flex size-12 items-center justify-center rounded-full transition-colors duration-fast ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent';
const idle = 'text-ink-tertiary';
const current = 'bg-accent-subtle text-accent';

// The sidebar is hidden below the tablet width, so the main destinations live in this floating bar.
export function MobileNav() {
  const t = useTranslations('shell.nav');
  const tTop = useTranslations('shell.topbar');
  const pathname = usePathname();
  const [moreOpen, setMoreOpen] = useState(false);
  const inTabs = mobileTabs.some((item) => isNavActive(pathname, item.href));
  const creating = isNavActive(pathname, '/create');

  return (
    <>
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-20 flex items-center gap-2 px-3 pb-3 md:hidden">
        <nav
          aria-label={t('main')}
          className="pointer-events-auto flex min-w-0 flex-1 items-center justify-between rounded-full border border-line bg-surface p-1 shadow-2"
        >
          {mobileTabs.map((item) => {
            const active = isNavActive(pathname, item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                aria-label={t(item.label)}
                className={cn(tab, active ? current : idle)}
              >
                <Icon className="size-5" strokeWidth={2} aria-hidden="true" />
              </Link>
            );
          })}
          <button
            type="button"
            aria-label={t('more')}
            aria-haspopup="dialog"
            onClick={() => setMoreOpen(true)}
            className={cn(tab, !inTabs && !creating ? current : idle)}
          >
            <LayoutGrid className="size-5" strokeWidth={2} aria-hidden="true" />
          </button>
        </nav>
        <Link
          href="/create"
          aria-label={tTop('createPost')}
          aria-current={creating ? 'page' : undefined}
          className="pointer-events-auto flex size-12 shrink-0 items-center justify-center rounded-full bg-accent text-accent-on shadow-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2"
        >
          <Plus className="size-6" strokeWidth={2} aria-hidden="true" />
        </Link>
      </div>
      <MobileMore open={moreOpen} pathname={pathname} onClose={() => setMoreOpen(false)} />
    </>
  );
}
