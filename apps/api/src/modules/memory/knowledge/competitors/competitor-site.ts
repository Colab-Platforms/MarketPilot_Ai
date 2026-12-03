import type { CompetitorProfile } from '@marketpilot/contracts';
import type { EvidencePage } from '@/modules/ai';
import type { CrawlerPort } from '../crawler/crawler.port';
import { classifyPath, planPages } from '../crawler/discover';
import { parsePage, type ParsedPage } from '../crawler/parse-page';
import { detectPlatform, fetchShopifyProducts, fetchWooProducts } from '../crawler/platforms';
import { loadRobots } from '../crawler/robots';
import { namedImages, pageLinks, type Candidate } from './product-images';
import { brandColors, marketplacesIn } from './site-signals';

const PAGE_FETCH = { maxBytes: 1_500_000, timeoutMs: 10_000, accept: 'text/html' };
const EXTRA_PAGES = 4;

export interface CompetitorSite {
  pages: EvidencePage[];
  catalogue: { name: string; priceMinor?: number; currency?: string; imageUrl?: string; category?: string }[];
  images: Candidate[];
  links: Candidate[];
  colors: string[];
  socials: CompetitorProfile['socials'];
  sellsOn: CompetitorProfile['sellsOn'];
}

const evidenceOf = (page: ParsedPage): EvidencePage => ({
  url: page.url,
  pageType: classifyPath(new URL(page.url).pathname),
  title: page.title,
  description: page.description,
  structured: page.jsonLd.length > 0 ? JSON.stringify(page.jsonLd) : '',
  text: page.text,
  images: page.images,
});

// The homepage and a few telling pages, with robots.txt respected.
export async function readSite(crawler: CrawlerPort, websiteUrl: string): Promise<CompetitorSite> {
  const robots = await loadRobots(crawler, new URL(websiteUrl).origin);
  if (!robots.isAllowed('/')) throw new Error('robots.txt does not allow reading this website');
  const home = await crawler.fetch(websiteUrl, PAGE_FETCH);
  if (home.status >= 400) throw new Error(`Homepage answered ${home.status}`);
  const first = parsePage(home.body, home.url);

  const images = namedImages(home.body, home.url);
  const others = await Promise.all(
    planPages(home.url, first.links, EXTRA_PAGES, robots).map(async ({ url }) => {
      try {
        const response = await crawler.fetch(url, PAGE_FETCH);
        if (response.status >= 400) return null;
        images.push(...namedImages(response.body, response.url));
        return parsePage(response.body, response.url);
      } catch {
        // One unreachable page does not spoil what the others say.
        return null;
      }
    }),
  );
  const parsed = [first, ...others.filter((p): p is ParsedPage => p !== null)];

  const platform = detectPlatform(first.platformHints);
  const origin = new URL(home.url).origin;
  const catalogue =
    platform === 'shopify'
      ? await fetchShopifyProducts(crawler, origin, first.currency, robots).catch(() => [])
      : platform === 'woocommerce'
        ? await fetchWooProducts(crawler, origin, robots).catch(() => [])
        : [];

  return {
    pages: parsed.map(evidenceOf),
    catalogue,
    images,
    links: pageLinks(parsed.flatMap((p) => p.links), home.url),
    colors: brandColors(home.body),
    socials: [...new Map(parsed.flatMap((p) => p.socials).map((s) => [s.provider, s])).values()],
    sellsOn: marketplacesIn(parsed.flatMap((p) => p.links)),
  };
}
