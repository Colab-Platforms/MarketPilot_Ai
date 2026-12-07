'use client';

import { Bell, BellOff } from 'lucide-react';
import { useTranslations } from 'next-intl';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@marketpilot/ui';

// No notification source exists yet, so the menu shows its empty state.
export function NotificationsMenu() {
  const t = useTranslations('shell.notifications');
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="sm" aria-label={t('title')} title={t('title')} className="w-control-sm px-0">
          <Bell className="size-5" strokeWidth={1.5} aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-menu">
        <DropdownMenuLabel className="text-label text-ink">{t('title')}</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <div className="flex flex-col items-center gap-2 px-4 py-6 text-center">
          <BellOff className="size-5 text-ink-tertiary" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-label text-ink">{t('caughtUp')}</p>
          <p className="text-caption text-ink-secondary">{t('hint')}</p>
        </div>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
