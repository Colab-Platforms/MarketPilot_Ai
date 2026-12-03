import * as cheerio from 'cheerio';
import type { CrawlerPort } from '../crawler/crawler.port';
import { parsePage } from '../crawler/parse-page';
import { loadRobots } from '../crawler/robots';

const PAGE_FETCH = { maxBytes: 1_500_000, timeoutMs: 10_000, accept: 'text/html' };

export interface Candidate {
  label: string;
  url: string;
}

const wordsOf = (value: string) => value.toLowerCase().split(/[^a-z0-9]+/).filter(Boolean);

// The candidate naming every word of the product, with the fewest extras, so a combo pack
// does not stand in for the single product.
export function bestMatch(name: string, candidates: Candidate[]): string | null {
  const wanted = wordsOf(name);
  if (wanted.length < 2) return null;
  let best: { url: string; size: number } | null = null;
  for (const candidate of candidates) {
    const words = new Set(wordsOf(candidate.label));
    if (!wanted.every((word) => words.has(word))) continue;
    if (!best || words.size < best.size) best = { url: candidate.url, size: words.size };
  }
  return best?.url ?? null;
}

const absolute = (raw: string | undefined, base: string): string | null => {
  if (!raw || raw.startsWith('data:')) return null;
  try {
    const url = new URL(raw, base);
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
};

// Every named image on the page. The shared page reader stops at the first few dozen, which
// on large shops are all menu icons and category tiles.
export function namedImages(html: string, pageUrl: string): Candidate[] {
  const $ = cheerio.load(html);
  return $('img[alt]')
    .toArray()
    .flatMap((element) => {
      const img = $(element);
      const url = absolute(img.attr('src'), pageUrl) ?? absolute(img.attr('data-src'), pageUrl);
      const label = img.attr('alt')?.trim();
      return url && label && !/\.svg(\?|$)/i.test(url) ? [{ label, url }] : [];
    });
}

// Links to their own pages, labelled by the address, which usually spells the product's name.
export function pageLinks(links: string[], siteUrl: string): Candidate[] {
  const host = new URL(siteUrl).hostname;
  return links.flatMap((url) => {
    const parsed = new URL(url);
    return parsed.hostname === host ? [{ label: decodeURIComponent(parsed.pathname), url }] : [];
  });
}

// A photo named on the pages we read, else the main picture of the product's own page.
export async function findProductImage(
  crawler: CrawlerPort,
  name: string,
  images: Candidate[],
  links: Candidate[],
): Promise<string | null> {
  const named = bestMatch(name, images);
  if (named) return named;
  const page = bestMatch(name, links);
  if (!page) return null;
  try {
    const robots = await loadRobots(crawler, new URL(page).origin);
    if (!robots.isAllowed(new URL(page).pathname)) return null;
    const response = await crawler.fetch(page, PAGE_FETCH);
    if (response.status >= 400) return null;
    return absolute(parsePage(response.body, response.url).openGraph['og:image'], response.url);
  } catch {
    // A product without a picture is still worth listing.
    return null;
  }
}
