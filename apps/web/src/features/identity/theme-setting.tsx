'use client';

import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { SegmentedControl } from '@marketpilot/ui';
import { applyTheme, type ThemeName } from '@/lib/theme';

export function ThemeSetting() {
  const t = useTranslations('settings.preferences.theme');
  const [theme, setTheme] = useState<ThemeName>('light');

  // The topbar toggle changes the attribute too, so follow it rather than own the value.
  useEffect(() => {
    const root = document.documentElement;
    const read = () => setTheme(root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light');
    read();
    const observer = new MutationObserver(read);
    observer.observe(root, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, []);

  return (
    <SegmentedControl
      label={t('title')}
      value={theme}
      onChange={applyTheme}
      options={[
        { value: 'light', label: t('light'), icon: <Sun className="size-4" strokeWidth={1.5} aria-hidden="true" /> },
        { value: 'dark', label: t('dark'), icon: <Moon className="size-4" strokeWidth={1.5} aria-hidden="true" /> },
      ]}
    />
  );
}
