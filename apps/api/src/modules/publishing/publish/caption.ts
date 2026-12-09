import type { PostPlatform } from '@marketpilot/contracts';

interface CaptionParts {
  caption: string;
  hashtags: string[];
  linkUrl: string | null;
  platform: PostPlatform;
}

const tag = (raw: string) => `#${raw.replace(/^#+/, '').trim()}`;

// Instagram does not make links in a caption clickable, so only Facebook gets the link.
export function composeCaption({ caption, hashtags, linkUrl, platform }: CaptionParts): string {
  const tags = hashtags.filter((raw) => raw.replace(/^#+/, '').trim()).map(tag).join(' ');
  const link = platform === 'facebook' && linkUrl ? linkUrl : '';
  return [caption.trim(), tags, link].filter(Boolean).join('\n\n');
}

// Instagram accepts JPEG only. Cloudinary converts on delivery when asked; other hosts pass through.
export function instagramImageUrl(url: string): string {
  const parsed = new URL(url);
  const marker = '/image/upload/';
  if (parsed.hostname !== 'res.cloudinary.com' || !parsed.pathname.includes(marker)) return url;
  if (parsed.pathname.includes('/f_jpg')) return url;
  parsed.pathname = parsed.pathname.replace(marker, `${marker}f_jpg/`);
  return parsed.toString();
}
