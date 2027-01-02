'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Lock } from 'lucide-react';
import { Dialog, cn } from '@marketpilot/ui';
import { isNavActive, mobileMore, type NavChild, type NavItem } from './nav-items';

const row = 'flex min-h-touch items-center gap-3 rounded-lg px-3 text-lead';

// Research has no landing page of its own, so the sheet lists its pages directly.
function flatten(items: NavItem[]): NavChild[] {
  return items.flatMap((item) => ('children' in item ? item.children : [item]));
}

export function MobileMore({ open, pathname, onClose }: { open: boolean; pathname: string; onClose: () => void }) {
  const t = useTranslations('shell.nav');
  return (
    <Dialog
      open={open}
      onOpenChange={(next) => (next ? null : onClose())}
      title={t('more')}
      className="mb-0 mt-auto !max-w-full rounded-b-none rounded-t-2xl"
    >
      {mobileMore.map((group) => (
        <nav key={group.label} aria-label={t(group.label)} className="flex flex-col gap-1">
          <p className="px-3 text-caption font-semibold uppercase tracking-wide text-ink-tertiary">{t(group.label)}</p>
          {flatten(group.items).map((item) => {
            const Icon = item.icon;
            if ('locked' in item) {
              return (
                <span key={item.label} className={cn(row, 'text-ink-tertiary')}>
                  <Icon className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span className="flex-1">{t(item.label)}</span>
                  <Lock className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
                  <span className="sr-only">{t('locked')}</span>
                </span>
              );
            }
            const active = isNavActive(pathname, item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onClose}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  row,
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  active ? 'bg-accent-subtle font-semibold text-accent' : 'font-medium text-ink-secondary',
                )}
              >
                <Icon className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
                {t(item.label)}
              </Link>
            );
          })}
        </nav>
      ))}
    </Dialog>
  );
}
