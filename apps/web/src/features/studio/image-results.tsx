'use client';

import Image from 'next/image';
import { ExternalLink, ImageIcon, RotateCcw } from 'lucide-react';
import { IMAGE_DESIGNS, IMAGE_FORMATS, type ImageGeneration } from '@marketpilot/contracts';
import { Alert, Badge, Button, Skeleton, cn } from '@marketpilot/ui';
import { EditInCopilotButton } from '@/features/copilot/edit-in-copilot-button';
import { FeedbackBar } from '@/features/library/feedback-bar';
import { ASPECT, StatusChip } from './generation-status';
import { isActive } from './studio-api';

const FORMAT_LABELS = new Map(IMAGE_FORMATS.map((f) => [f.value, f.label]));
const DESIGN_LABELS = new Map(IMAGE_DESIGNS.map((d) => [d.value, d.label]));
const timeFormat = new Intl.DateTimeFormat('en-IN', {
  day: 'numeric',
  month: 'short',
  hour: 'numeric',
  minute: '2-digit',
});
const RECENT_SHOWN = 12;

interface LatestBatchProps {
  generation: ImageGeneration | null;
  isNewest: boolean;
  retrying: boolean;
  canEdit: boolean;
  onRetry: (generation: ImageGeneration) => void;
}

// The batch in focus: the newest one, or one picked from Recent images.
export function LatestBatch({ generation, isNewest, retrying, canEdit, onRetry }: LatestBatchProps) {
  if (!generation) {
    return (
      <section
        aria-labelledby="latest-title"
        className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-strong bg-surface px-6 py-16 text-center"
      >
        <span
          aria-hidden="true"
          className="flex size-12 items-center justify-center rounded-full bg-accent-subtle text-accent"
        >
          <ImageIcon className="size-6" strokeWidth={2} />
        </span>
        <h2 id="latest-title" className="text-heading">
          Your first images will show up here
        </h2>
        <p className="max-w-prose text-body text-ink-secondary">
          Describe what the image should show, pick a product if you like, then press Generate.
        </p>
      </section>
    );
  }

  const active = isActive(generation);
  const aspect = ASPECT[generation.format];
  const meta = [
    DESIGN_LABELS.get(generation.design),
    FORMAT_LABELS.get(generation.format),
    generation.productName,
    timeFormat.format(new Date(generation.createdAt)),
  ].filter(Boolean);

  return (
    <section
      aria-labelledby="latest-title"
      aria-live="polite"
      className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5 md:p-6"
    >
      <div className="flex flex-wrap items-start gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="flex items-center gap-2">
            <h2 id="latest-title" className="font-display text-title font-bold">
              {isNewest ? 'Latest' : 'Earlier images'}
            </h2>
            <StatusChip generation={generation} />
          </span>
          <span className="line-clamp-2 text-body font-semibold">{generation.brief}</span>
          <span className="text-caption text-ink-tertiary">
            {meta.join(' · ')}
            {generation.headline ? ` · Text: “${generation.headline}”` : ''}
          </span>
        </div>
      </div>

      {active ? (
        <div role="status" className="flex flex-col gap-3">
          <span className="text-body text-ink-secondary">
            Making {generation.variants} {generation.variants === 1 ? 'image' : 'images'}. This
            usually takes under a minute.
          </span>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-3">
            {Array.from({ length: generation.variants }, (_, i) => (
              <Skeleton key={i} className={cn('w-full rounded-lg', aspect)} />
            ))}
          </div>
        </div>
      ) : null}

      {generation.images.length > 0 ? (
        <ul
          className="grid list-none grid-cols-1 gap-4 p-0 sm:grid-cols-2 xl:grid-cols-3"
          aria-label="Generated images"
        >
          {generation.images.map((image, i) => (
            <li key={image.id} className="flex flex-col gap-2">
              <a
                href={image.url}
                target="_blank"
                rel="noreferrer"
                className={cn(
                  'relative block w-full overflow-hidden rounded-lg border border-line bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  aspect,
                )}
              >
                <Image
                  src={image.url}
                  alt={`Option ${i + 1}: ${generation.brief}`}
                  fill
                  unoptimized
                  className="object-cover"
                />
                <Badge className="absolute left-2 top-2 font-semibold">AI draft</Badge>
                <span className="absolute bottom-2 right-2 flex h-control w-control items-center justify-center rounded-md bg-surface text-ink shadow-1">
                  <ExternalLink className="size-4" strokeWidth={2} aria-hidden="true" />
                </span>
                <span className="sr-only">(option {i + 1}, opens full size in a new tab)</span>
              </a>
              {canEdit ? (
                <EditInCopilotButton imageId={image.id} url={image.url} label={generation.brief} />
              ) : null}
              {image.assetId ? (
                <FeedbackBar
                  compact
                  rateable
                  assetId={image.assetId}
                  styleReference={image.styleReference}
                  feedback={image.feedback}
                />
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}

      {!active && generation.message ? (
        <Alert tone={generation.images.length > 0 ? 'info' : 'danger'}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span>{generation.message}</span>
            <Button
              variant="secondary"
              className="min-h-touch"
              loading={retrying}
              onClick={() => onRetry(generation)}
            >
              <RotateCcw className="size-4" strokeWidth={2} aria-hidden="true" />
              Try again
            </Button>
          </div>
        </Alert>
      ) : null}
    </section>
  );
}

interface RecentImagesProps {
  generations: ImageGeneration[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

// Earlier batches as one grid of thumbnails. Choosing one brings its batch up top.
export function RecentImages({ generations, selectedId, onSelect }: RecentImagesProps) {
  const tiles = generations.flatMap((g) =>
    g.images.length > 0
      ? g.images.map((image) => ({
          key: image.id,
          generation: g,
          url: image.url as string | null,
          styleReference: image.styleReference,
        }))
      : [{ key: g.id, generation: g, url: null, styleReference: false }],
  );
  if (tiles.length === 0) return null;
  const shown = tiles.slice(0, RECENT_SHOWN);

  return (
    <section aria-labelledby="recent-title" className="flex flex-col gap-3">
      <div className="flex items-baseline gap-2">
        <h2 id="recent-title" className="text-heading">
          Recent images
        </h2>
        {tiles.length > RECENT_SHOWN ? (
          <span className="text-caption text-ink-tertiary">
            Showing the latest {RECENT_SHOWN}. All of them are in your Library.
          </span>
        ) : null}
      </div>
      <ul className="grid list-none grid-cols-3 gap-2 p-0 md:grid-cols-4 xl:grid-cols-6">
        {shown.map(({ key, generation, url, styleReference }) => (
          <li key={key}>
            <button
              type="button"
              onClick={() => onSelect(generation.id)}
              aria-pressed={generation.id === selectedId}
              aria-label={`Show images for: ${generation.brief}`}
              className={cn(
                'relative block aspect-square w-full overflow-hidden rounded-md border-2 bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                generation.id === selectedId
                  ? 'border-accent'
                  : 'border-transparent hover:border-line-strong',
              )}
            >
              {url ? (
                <Image src={url} alt="" fill unoptimized sizes="160px" className="object-cover" />
              ) : (
                <span className="flex h-full items-center justify-center p-2 text-caption text-ink-tertiary">
                  {isActive(generation) ? 'Making…' : 'No image'}
                </span>
              )}
              {styleReference ? (
                <Badge tone="warning" className="absolute bottom-1 left-1 font-semibold">
                  Style
                </Badge>
              ) : null}
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
