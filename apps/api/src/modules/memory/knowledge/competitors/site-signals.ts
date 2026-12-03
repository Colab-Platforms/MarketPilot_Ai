import type { CompetitorProfile } from '@marketpilot/contracts';

const MARKETPLACES: [string, RegExp][] = [
  ['Amazon', /(^|\.)amazon\.(in|com)$/],
  ['Flipkart', /(^|\.)flipkart\.com$/],
  ['Nykaa', /(^|\.)nykaa\.com$/],
  ['Meesho', /(^|\.)meesho\.com$/],
  ['Myntra', /(^|\.)myntra\.com$/],
  ['BigBasket', /(^|\.)bigbasket\.com$/],
  ['Blinkit', /(^|\.)blinkit\.com$/],
  ['Zepto', /(^|\.)zeptonow\.com$/],
  ['1mg', /(^|\.)1mg\.com$/],
];

// Only marketplaces their own pages link to: absence here does not mean they do not sell there.
export function marketplacesIn(links: string[]): CompetitorProfile['sellsOn'] {
  const found = new Map<string, string>();
  for (const link of links) {
    let host: string;
    try {
      host = new URL(link).hostname.toLowerCase();
    } catch {
      continue;
    }
    const match = MARKETPLACES.find(([, pattern]) => pattern.test(host));
    if (match && !found.has(match[0])) found.set(match[0], link);
  }
  return [...found].map(([name, url]) => ({ name, url }));
}

const isGrey = (hex: string) => {
  const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  return Math.max(...channels) - Math.min(...channels) < 24;
};

// The declared theme colour first, then the colours the page's own styles use most.
export function brandColors(html: string): string[] {
  const theme = /<meta[^>]+name=["']theme-color["'][^>]+content=["'](#[0-9a-f]{6})["']/i.exec(html)?.[1];
  const styles = [...html.matchAll(/<style[^>]*>([\s\S]*?)<\/style>|style="([^"]*)"/gi)].map((m) => m[1] ?? m[2] ?? '');
  const counts = new Map<string, number>();
  for (const [hex] of styles.join(' ').matchAll(/#[0-9a-f]{6}\b/gi)) {
    const key = hex.toUpperCase();
    if (!isGrey(key)) counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  const common = [...counts].sort((a, b) => b[1] - a[1]).map(([hex]) => hex);
  return [...new Set([...(theme ? [theme.toUpperCase()] : []), ...common])].slice(0, 3);
}
