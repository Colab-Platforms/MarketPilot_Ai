'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useQueryClient } from '@tanstack/react-query';
import { ChevronDown, CreditCard, IdCard, Inbox, Languages, LifeBuoy, LogOut, Moon, Settings, UserRound, Users } from 'lucide-react';
import {
  Avatar,
  Badge,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@marketpilot/ui';
import { LOCALES, type Locale } from '@marketpilot/contracts';
import { useAuthStore } from '@/lib/auth-store';
import { useChooseLocale } from './language-setting';
import { useSupportAccess } from '@/features/support/support-api';
import { signOut } from '@/lib/session';
import { toggleTheme } from '@/lib/theme';

const LINKS = [
  { label: 'yourProfile', href: '/settings#profile', icon: UserRound },
  { label: 'brandProfile', href: '/brand', icon: IdCard },
  { label: 'leads', href: '/leads', icon: Users },
  { label: 'billing', href: '/settings#billing', icon: CreditCard },
  { label: 'settings', href: '/settings', icon: Settings },
  { label: 'helpDesk', href: '/help-desk', icon: LifeBuoy },
] as const;

const iconProps = { className: 'size-4', strokeWidth: 1.5, 'aria-hidden': true } as const;

export function UserMenu() {
  const t = useTranslations('shell.userMenu');
  const tTheme = useTranslations('shell.topbar');
  const tRoles = useTranslations('common.roles');
  const router = useRouter();
  const queryClient = useQueryClient();
  const context = useAuthStore((state) => state.context);
  const name = context?.user.name ?? t('account');
  const { active, choose } = useChooseLocale();
  const isStaff = useSupportAccess().data?.staff === true;
  const other: Locale = LOCALES.find((l) => l.value !== active)?.value ?? active;
  const otherLabel = LOCALES.find((l) => l.value === other)?.label ?? other;

  async function onSignOut() {
    await signOut();
    queryClient.clear();
    router.replace('/login');
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t('open')}
        className="flex items-center gap-1 rounded-full p-0.5 transition-colors duration-fast ease-standard hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-surface data-[state=open]:bg-subtle md:pr-2"
      >
        <Avatar name={name} />
        <ChevronDown className="hidden size-4 text-ink-tertiary md:block" strokeWidth={1.5} aria-hidden="true" />
      </DropdownMenuTrigger>
      <DropdownMenuContent className="w-menu">
        <DropdownMenuLabel className="flex items-center gap-3">
          <Avatar name={name} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-label text-ink">{name}</p>
            <p className="truncate text-caption text-ink-secondary">{context?.user.email}</p>
          </div>
        </DropdownMenuLabel>
        {context ? (
          <div className="mx-3 mb-2 flex items-center justify-between gap-2 rounded-sm bg-subtle px-3 py-2">
            <span className="truncate text-caption text-ink-secondary">{context.workspace.name}</span>
            <Badge tone="accent">{tRoles(context.role)}</Badge>
          </div>
        ) : null}
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          {LINKS.map(({ label, href, icon: Icon }) => (
            <DropdownMenuItem key={href} asChild>
              <Link href={href}>
                <Icon {...iconProps} />
                {t(label)}
              </Link>
            </DropdownMenuItem>
          ))}
          {isStaff ? (
            <DropdownMenuItem asChild>
              <Link href="/admin/support">
                <Inbox {...iconProps} />
                {t('supportInbox')}
              </Link>
            </DropdownMenuItem>
          ) : null}
          <DropdownMenuItem onSelect={toggleTheme}>
            <Moon {...iconProps} />
            {tTheme('switchTheme')}
          </DropdownMenuItem>
          <DropdownMenuItem onSelect={() => void choose(other)}>
            <Languages {...iconProps} />
            <span className="flex-1">{t('language')}</span>
            <span lang={other} className="text-caption text-ink-secondary">
              {otherLabel}
            </span>
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem tone="danger" onSelect={() => void onSignOut()}>
          <LogOut {...iconProps} />
          {t('signOut')}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
