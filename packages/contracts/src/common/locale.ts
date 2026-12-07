import { z } from 'zod';

// The language of the screens. It is separate from the language posts are written in.
export const LOCALES = [
  { value: 'en', label: 'English' },
  { value: 'hi', label: 'हिन्दी' },
] as const;
export const localeSchema = z.enum(['en', 'hi']);
export type Locale = z.infer<typeof localeSchema>;
export const DEFAULT_LOCALE: Locale = 'en';
export const LOCALE_COOKIE = 'mp-locale';

export const updateLocaleSchema = z.object({ locale: localeSchema }).strict();
export type UpdateLocaleInput = z.infer<typeof updateLocaleSchema>;

export function toLocale(value: string | null | undefined): Locale {
  const parsed = localeSchema.safeParse(value);
  return parsed.success ? parsed.data : DEFAULT_LOCALE;
}

// The first language the browser lists that we offer; English when none matches.
export function localeFromAcceptLanguage(header: string | null | undefined): Locale {
  for (const part of (header ?? '').split(',')) {
    const tag = part.split(';')[0]?.trim().toLowerCase() ?? '';
    const primary = tag.split('-')[0];
    const match = LOCALES.find((locale) => locale.value === primary);
    if (match) return match.value;
  }
  return DEFAULT_LOCALE;
}
