'use client';

import { Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@marketpilot/ui';
import { toggleTheme } from '@/lib/theme';

export function ThemeToggle({ className }: { className?: string }) {
  const t = useTranslations('shell.topbar');
  return (
    <Button
      variant="ghost"
      size="sm"
      aria-label={t('switchThemeAria')}
      title={t('switchTheme')}
      onClick={toggleTheme}
      className={className}
    >
      <Sun
        className="hidden size-4 [html[data-theme=dark]_&]:block"
        strokeWidth={1.5}
        aria-hidden="true"
      />
      <Moon
        className="size-4 [html[data-theme=dark]_&]:hidden"
        strokeWidth={1.5}
        aria-hidden="true"
      />
    </Button>
  );
}
