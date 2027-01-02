'use client';

import { Check, ChevronDown, Globe } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { LOCALES } from '@marketpilot/contracts';
import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@marketpilot/ui';
import { useChooseLocale } from '@/features/identity/language-setting';

// Phones switch language from the account menu instead.
export function LanguageMenu() {
  const t = useTranslations('shell.topbar');
  const { active, choose } = useChooseLocale();
  const activeLabel = LOCALES.find((locale) => locale.value === active)?.label ?? active;
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" title={t('language')} className="hidden min-h-touch gap-2 px-3 font-semibold lg:inline-flex">
          <Globe className="size-5" strokeWidth={1.5} aria-hidden="true" />
          <span className="sr-only">{t('language')}: </span>
          <span lang={active}>{activeLabel}</span>
          <ChevronDown className="size-4 text-ink-tertiary" strokeWidth={1.5} aria-hidden="true" />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent>
        {LOCALES.map((locale) => (
          <DropdownMenuItem
            key={locale.value}
            lang={locale.value}
            aria-current={locale.value === active ? 'true' : undefined}
            onSelect={() => {
              if (locale.value !== active) void choose(locale.value);
            }}
          >
            <span className="flex-1">{locale.label}</span>
            {locale.value === active ? <Check className="size-4" strokeWidth={2} aria-hidden="true" /> : null}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
