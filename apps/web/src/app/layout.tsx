import type { Metadata, Viewport } from 'next';
import { GeistMono } from 'geist/font/mono';
import { GeistSans } from 'geist/font/sans';
import { NextIntlClientProvider } from 'next-intl';
import { getLocale } from 'next-intl/server';
import { MetaPixel } from '@/components/analytics/meta-pixel';
import { env } from '@/lib/env';
import { AppProviders } from '@/providers/app-providers';
import { themeInitScript } from '@/lib/theme';
import '@/styles/globals.css';

export const metadata: Metadata = {
  title: { default: 'MarketPilot', template: '%s | MarketPilot' },
  description: 'Run your marketing from one workspace.',
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  return (
    <html lang={locale} className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        <NextIntlClientProvider>
          <AppProviders>{children}</AppProviders>
          <MetaPixel pixelId={env.metaPixelId} />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}
