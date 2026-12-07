import { cookies, headers } from 'next/headers';
import { getRequestConfig } from 'next-intl/server';
import { LOCALE_COOKIE, localeFromAcceptLanguage, localeSchema } from '@marketpilot/contracts';

// No locale in the URL: the app sits behind login. The cookie is written when a visitor picks a
// language (the switcher on the sign-in pages, or Settings). Before that, the browser's language
// is only a default; nothing is stored until they choose.
export default getRequestConfig(async () => {
  const saved = localeSchema.safeParse((await cookies()).get(LOCALE_COOKIE)?.value);
  const locale = saved.success ? saved.data : localeFromAcceptLanguage((await headers()).get('accept-language'));
  const messages = (await import(`../messages/${locale}`)).default;
  return { locale, messages };
});
