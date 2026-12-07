'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Play } from 'lucide-react';
import { POST_MEDIA_MAX } from '@marketpilot/contracts';
import { Alert, Button, Input, SegmentedControl, Skeleton, cn } from '@marketpilot/ui';
import { useAssets } from '@/features/library/library-api';
import { MediaThumb, mediaSummary } from './post-display';

// Order of picking is the order in a carousel. A video always stands alone.
export function MediaPicker({ value, onChange }: { value: string[]; onChange: (ids: string[]) => void }) {
  const assets = useAssets({ kind: null, source: null });
  const [query, setQuery] = useState('');
  const [limitHit, setLimitHit] = useState(false);
  const [pickedTab, setTab] = useState<'image' | 'video' | null>(null);
  const all = assets.data?.pages.flatMap((page) => page.assets) ?? [];
  const needle = query.trim().toLowerCase();
  // Images and videos are listed apart: a post is either a set of images or one video.
  const tab = pickedTab ?? all.find((asset) => asset.id === value[0])?.kind ?? 'image';
  const inTab = all.filter((asset) => (asset.kind === 'video') === (tab === 'video'));
  const items = needle ? inTab.filter((asset) => (asset.name ?? '').toLowerCase().includes(needle)) : inTab;
  const countOf = (kind: 'image' | 'video') => all.filter((asset) => (asset.kind === 'video') === (kind === 'video')).length;

  if (assets.isPending) return <Skeleton className="h-thumb w-full" />;
  if (assets.isError) return <Alert tone="danger">We could not load your library.</Alert>;
  if (all.length === 0) {
    return (
      <p className="text-body text-ink-secondary">
        Your library is empty.{' '}
        <Link href="/create" className="text-accent underline underline-offset-2">
          Make something first
        </Link>
        .
      </p>
    );
  }

  const toggle = (id: string) => {
    if (value.includes(id)) return onChange(value.filter((v) => v !== id));
    const isVideo = (assetId: string) => all.find((a) => a.id === assetId)?.kind === 'video';
    if (!isVideo(id) && !value.some(isVideo) && value.length >= POST_MEDIA_MAX) return setLimitHit(true);
    setLimitHit(false);
    onChange(isVideo(id) || value.some(isVideo) ? [id] : [...value, id]);
  };

  return (
    <div className="flex flex-col gap-2">
      <p className="text-caption text-ink-secondary" aria-live="polite">
        {limitHit
          ? `A carousel holds up to ${POST_MEDIA_MAX} images. Unpick one to add another.`
          : mediaSummary(value.map((id) => all.find((asset) => asset.id === id)?.kind), POST_MEDIA_MAX)}
      </p>
      <SegmentedControl
        label="File type"
        value={tab === 'video' ? 'video' : 'image'}
        onChange={setTab}
        options={[
          { value: 'image', label: `Images ${countOf('image')}` },
          { value: 'video', label: `Videos ${countOf('video')}` },
        ]}
      />
      <Input type="search" aria-label="Search your files" placeholder="Search your files" value={query} onChange={(event) => setQuery(event.target.value)} />
      {items.length === 0 ? <p className="text-body text-ink-secondary">No files match that search.</p> : null}
      <ul className="grid grid-cols-3 gap-2 md:grid-cols-5">
        {items.map((asset) => {
          const position = value.indexOf(asset.id);
          return (
            <li key={asset.id}>
              <button
                type="button"
                aria-pressed={position >= 0}
                aria-label={asset.name ?? (asset.kind === 'video' ? 'Video' : 'Image')}
                onClick={() => toggle(asset.id)}
                className={cn(
                  'relative block aspect-square w-full overflow-hidden rounded-md border border-line bg-muted',
                  'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                  position >= 0 && 'ring-2 ring-accent',
                )}
              >
                <MediaThumb media={{ assetId: asset.id, kind: asset.kind, url: asset.url }} />
                {asset.kind === 'video' ? (
                  <span className="absolute bottom-1 right-1 inline-flex size-6 items-center justify-center rounded-full bg-ink text-surface">
                    <Play className="size-3" strokeWidth={1.5} aria-hidden="true" />
                  </span>
                ) : null}
                {position >= 0 ? (
                  <span className="absolute left-1 top-1 inline-flex size-6 items-center justify-center rounded-full bg-accent text-label text-accent-on">
                    {position + 1}
                  </span>
                ) : null}
              </button>
            </li>
          );
        })}
      </ul>
      {assets.hasNextPage ? (
        <Button variant="ghost" size="sm" loading={assets.isFetchingNextPage} onClick={() => void assets.fetchNextPage()}>
          Show more files
        </Button>
      ) : null}
    </div>
  );
}
