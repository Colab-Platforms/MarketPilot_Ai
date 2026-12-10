import { Facebook, Instagram, type LucideIcon } from 'lucide-react';
import type { Post, PostPlatform } from '@marketpilot/contracts';
import { cn } from '@marketpilot/ui';
import { usePostText } from './post-text';

const ICON: Record<PostPlatform, LucideIcon> = { instagram: Instagram, facebook: Facebook };

export function PlatformIcons({ post, className }: { post: Post; className?: string }) {
  const text = usePostText();
  return (
    <span className={cn('flex items-center gap-1', className)} title={text.platforms(post)}>
      {post.targets.map((target) => {
        const Icon = ICON[target.platform];
        return <Icon key={target.platform} className="size-4" strokeWidth={1.5} aria-hidden="true" />;
      })}
      <span className="sr-only">{text.platforms(post)}</span>
    </span>
  );
}
