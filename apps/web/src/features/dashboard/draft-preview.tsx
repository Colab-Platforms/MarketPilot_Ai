import Image from 'next/image';
import type { PostMedia } from '@marketpilot/contracts';
import { cn } from '@marketpilot/ui';

// Contained, not cropped: the owner is approving the whole picture, including its words.
export function DraftPreview({ media, alt, className }: { media: PostMedia | undefined; alt: string; className?: string }) {
  return (
    <div className={cn('relative overflow-hidden rounded-lg bg-muted', className)}>
      {media?.kind === 'video' ? (
        <video src={`${media.url}#t=0.1`} preload="metadata" muted playsInline aria-label={alt} className="size-full object-contain" />
      ) : media ? (
        <Image src={media.url} alt={alt} fill unoptimized sizes="25vw" className="object-contain" />
      ) : null}
    </div>
  );
}
