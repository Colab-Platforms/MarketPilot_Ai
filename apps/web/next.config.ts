import type { NextConfig } from 'next';
import { PHASE_DEVELOPMENT_SERVER } from 'next/constants';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const config = (phase: string): NextConfig => ({
  reactStrictMode: true,
  transpilePackages: ['@marketpilot/ui'],
  poweredByHeader: false,
  // The default bottom-left badge covers the sidebar's Settings link in development.
  devIndicators: { position: 'bottom-right' },
  // Keep development and production build output separate.
  distDir: process.env.NEXT_DIST_DIR ?? (phase === PHASE_DEVELOPMENT_SERVER ? '.next-dev' : '.next'),
  // When web and API live on unrelated domains, serve the API from the web's own origin:
  // its SameSite=Lax cookies are otherwise not kept by the browser.
  async rewrites() {
    const target = process.env.API_PROXY_TARGET;
    return target ? [{ source: '/v1/:path*', destination: `${target}/v1/:path*` }] : [];
  },
});

export default (phase: string) => withNextIntl(config(phase));
