import { marketingFontVariables } from '@/features/marketing/fonts';
import { SiteFooter } from '@/features/marketing/site-footer';
import { SiteHeader } from '@/features/marketing/site-header';
import '@/features/marketing/marketing.css';

export default function MarketingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div data-surface="marketing" className={`${marketingFontVariables} bg-canvas font-sans text-ink`}>
      <SiteHeader />
      <main>{children}</main>
      <SiteFooter />
    </div>
  );
}
