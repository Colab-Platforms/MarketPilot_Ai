import type { NextConfig } from 'next';
import createNextIntlPlugin from 'next-intl/plugin';

const withNextIntl = createNextIntlPlugin('./src/i18n/request.ts');

const config: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@marketpilot/ui'],
  poweredByHeader: false,
  // The default bottom-left badge covers the sidebar's Settings link in development.
  devIndicators: { position: 'bottom-right' },
  // Lets a verification build run beside a live dev server without sharing `.next`.
  distDir: process.env.NEXT_DIST_DIR ?? '.next',
  // When web and API live on unrelated domains, serve the API from the web's own origin:
  // its SameSite=Lax cookies are otherwise not kept by the browser.
  async rewrites() {
    const target = process.env.API_PROXY_TARGET;
    return target ? [{ source: '/v1/:path*', destination: `${target}/v1/:path*` }] : [];
  },
};

export default withNextIntl(config);
