'use client';

import Image from 'next/image';
import { X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@marketpilot/ui';
import { useCopilotStore } from './copilot-store';

// The image the next messages are about, shown above the composer until removed.
export function CopilotSelectedImage() {
  const t = useTranslations('copilot.images');
  const image = useCopilotStore((s) => s.image);
  const clearImage = useCopilotStore((s) => s.clearImage);
  if (!image) return null;
  return (
    <div className="flex items-center gap-2 px-3 pt-3">
      <span className="relative size-12 shrink-0 overflow-hidden rounded-sm border border-line">
        <Image src={image.url} alt="" fill unoptimized className="object-cover" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block text-label text-ink">{t('editing')}</span>
        <span className="block truncate text-caption text-ink-secondary">{image.label}</span>
      </span>
      <Button
        type="button"
        variant="ghost"
        size="sm"
        className="w-control-sm px-0"
        aria-label={t('removeFromChat')}
        onClick={clearImage}
      >
        <X className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </Button>
    </div>
  );
}

// The same image as shown on the message it was sent with.
export function AttachedImage({ url, label }: { url: string; label: string }) {
  const t = useTranslations('copilot.images');
  return (
    <a
      href={url}
      target="_blank"
      rel="noreferrer"
      className="relative block size-16 overflow-hidden rounded-md border border-line focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
    >
      <Image src={url} alt={t('attached', { label })} fill unoptimized className="object-cover" />
    </a>
  );
}
