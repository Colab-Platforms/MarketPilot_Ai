'use client';

import Image from 'next/image';
import { Star } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { cn, initialsOf } from '@marketpilot/ui';
import { formatRupees } from '@/features/fields/field-draft';

// Stand-ins for items without a photo.
const TONES = ['bg-success-subtle', 'bg-accent-subtle', 'bg-highlight-subtle', 'bg-info-subtle', 'bg-warning-subtle', 'bg-muted'];

export interface TileItem {
  id: string;
  name: string;
  priceMinor: number | null;
  description: string | null;
  imageUrl: string | null;
  featured: boolean;
}

interface OfferingTileProps {
  item: TileItem;
  index: number;
  canEdit: boolean;
  starring: boolean;
  onStar: () => void;
  onOpen: () => void;
}

// The photo of an item, or its initials on a tint when it has none.
export function OfferingArt({ name, imageUrl, index }: { name: string; imageUrl: string | null; index: number }) {
  return imageUrl ? (
    // Packshots come in every shape, so the whole photo is fitted on white, never cropped.
    <div aria-hidden="true" className="relative aspect-square overflow-hidden rounded-lg bg-tile-white">
      <Image src={imageUrl} alt="" fill unoptimized sizes="400px" className="object-contain p-2" />
    </div>
  ) : (
    <div
      aria-hidden="true"
      className={cn('flex aspect-square items-center justify-center rounded-lg font-display text-display font-bold text-ink-secondary', TONES[index % TONES.length])}
    >
      {initialsOf(name)}
    </div>
  );
}

export function OfferingTile({ item, index, canEdit, starring, onStar, onOpen }: OfferingTileProps) {
  const t = useTranslations('brand.catalogue');
  return (
    <li className="relative flex flex-col gap-2 rounded-xl border border-line bg-surface p-2 transition-shadow duration-fast ease-standard hover:shadow-1">
      <OfferingArt name={item.name} imageUrl={item.imageUrl} index={index} />
      <div className="flex flex-1 flex-col gap-1 px-1 pb-1">
        <h3 className="line-clamp-2 text-body font-semibold text-ink">
          {canEdit ? (
            // The ::after stretches the button over the whole card.
            <button
              type="button"
              aria-label={t('card.openAria', { name: item.name })}
              onClick={onOpen}
              className="text-left after:absolute after:inset-0 after:rounded-xl focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-accent"
            >
              {item.name}
            </button>
          ) : (
            item.name
          )}
        </h3>
        <p className="font-display text-heading font-bold tabular-nums text-ink">
          {item.priceMinor === null ? t('card.noPrice') : formatRupees(item.priceMinor / 100)}
        </p>
        <p className="line-clamp-2 text-label font-normal text-ink-secondary">{item.description ?? t('page.noDescription')}</p>
      </div>
      {canEdit ? (
        <button
          type="button"
          aria-pressed={item.featured}
          aria-label={t(item.featured ? 'card.unstar' : 'card.star', { name: item.name })}
          disabled={starring}
          onClick={onStar}
          className={cn(
            'absolute right-3 top-3 flex h-control-sm w-control-sm items-center justify-center rounded-full bg-surface shadow-1 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60',
            item.featured ? 'text-warning' : 'text-ink-tertiary',
          )}
        >
          <Star className="size-4" strokeWidth={2} fill={item.featured ? 'currentColor' : 'none'} aria-hidden="true" />
        </button>
      ) : item.featured ? (
        <span className="absolute right-3 top-3 flex size-8 items-center justify-center rounded-full bg-surface text-warning shadow-1">
          <Star className="size-4" fill="currentColor" aria-label={t('card.bestSeller')} />
        </span>
      ) : null}
    </li>
  );
}
