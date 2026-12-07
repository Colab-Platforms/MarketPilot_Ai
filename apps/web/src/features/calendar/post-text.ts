import { useTranslations } from 'next-intl';
import type { Post, PostFormat, PostPlatform, PostStatus } from '@marketpilot/contracts';

export function usePostText() {
  const t = useTranslations('calendar');
  const format = (value: PostFormat) => t(`format.${value}`);
  return {
    status: (value: PostStatus) => t(`status.${value}`),
    platform: (value: PostPlatform) => t(`platform.${value}`),
    format,
    platforms: (post: Post) => post.targets.map((target) => t(`platform.${target.platform}`)).join(' + '),
    name: (post: Post) =>
      post.title || post.caption.split('\n')[0] || t('untitled', { format: format(post.format).toLowerCase() }),
    mediaSummary(kinds: (string | undefined)[], max: number) {
      if (kinds.length === 0) return t('media.none', { max });
      if (kinds.includes('video')) return t('media.video');
      if (kinds.length === 1) return t('media.single', { max });
      return t('media.carousel', { count: kinds.length, max });
    },
  };
}
