'use client';

import { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { ChevronDown, Lock } from 'lucide-react';
import { cn } from '@marketpilot/ui';
import { isNavActive, type NavChild, type NavLinkItem, type NavParent } from './nav-items';

export const navFocusRing =
  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface';

const row =
  'flex min-h-touch w-full items-center justify-center gap-3 rounded-lg transition-colors duration-fast ease-standard xl:justify-start xl:px-3';
const idle = 'font-medium text-ink-secondary hover:bg-subtle hover:text-ink';
const current = 'bg-accent-subtle font-semibold text-accent';
const labelClass = 'sr-only text-lead leading-6 xl:not-sr-only xl:flex-1 xl:truncate xl:whitespace-nowrap xl:text-left';

export function SidebarLink({ item, pill }: { item: NavLinkItem; pill?: string }) {
  const t = useTranslations('shell.nav');
  const active = isNavActive(usePathname(), item.href);
  const Icon = item.icon;
  const label = t(item.label);
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      title={label}
      className={cn(row, navFocusRing, active ? current : idle)}
    >
      <Icon className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span className={labelClass}>{label}</span>
      {pill ? (
        <span className="hidden h-6 items-center rounded-full bg-subtle px-2 text-caption font-semibold tabular-nums text-ink-secondary xl:inline-flex">
          {pill}
        </span>
      ) : null}
    </Link>
  );
}

// The icon rail has no room to indent, so child pages show their own icons there instead of text.
function SidebarChild({ item }: { item: NavChild }) {
  const t = useTranslations('shell.nav');
  const pathname = usePathname();
  const Icon = item.icon;
  const label = t(item.label);
  const childLabel = 'sr-only text-body xl:not-sr-only xl:flex-1 xl:truncate';

  if ('locked' in item) {
    return (
      <span title={`${label} · ${t('locked')}`} className={cn(row, 'text-ink-tertiary')}>
        <Icon className="size-4 shrink-0 xl:hidden" strokeWidth={2} aria-hidden="true" />
        <span className={childLabel}>{label}</span>
        <Lock className="hidden size-4 shrink-0 xl:block" strokeWidth={2} aria-hidden="true" />
        <span className="sr-only">{t('locked')}</span>
      </span>
    );
  }

  const active = isNavActive(pathname, item.href);
  return (
    <Link
      href={item.href}
      aria-current={active ? 'page' : undefined}
      title={label}
      className={cn(row, navFocusRing, active ? current : idle)}
    >
      <Icon className="size-4 shrink-0 xl:hidden" strokeWidth={2} aria-hidden="true" />
      <span className={childLabel}>{label}</span>
    </Link>
  );
}

export function SidebarGroupItem({ item }: { item: NavParent }) {
  const t = useTranslations('shell.nav');
  const within = isNavActive(usePathname(), item.base);
  const [toggled, setToggled] = useState<boolean | null>(null);
  const open = toggled ?? within;
  const Icon = item.icon;
  const label = t(item.label);
  const listId = `nav-${item.label}`;
  return (
    <div className="flex flex-col gap-1">
      <button
        type="button"
        aria-expanded={open}
        aria-controls={listId}
        title={label}
        onClick={() => setToggled(!open)}
        className={cn(row, navFocusRing, within && !open ? current : idle)}
      >
        <Icon className="size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
        <span className={labelClass}>{label}</span>
        <ChevronDown
          className={cn('hidden size-4 shrink-0 transition-transform duration-base ease-standard xl:block', open && 'rotate-180')}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <div id={listId} className="flex flex-col gap-1 xl:ml-5 xl:border-l xl:border-line xl:pl-2">
          {item.children.map((child) => (
            <SidebarChild key={child.label} item={child} />
          ))}
        </div>
      ) : null}
    </div>
  );
}
