'use client';

import { useState } from 'react';
import type { Post, ReadyToSchedule } from '@marketpilot/contracts';
import { Alert, SegmentedControl, Skeleton } from '@marketpilot/ui';
import { useReadyToSchedule } from './calendar-api';
import { MediaThumb, PostRow } from './post-display';

interface ReadyTrayProps {
  onOpenPost: (post: Post) => void;
  onPickAsset: (assetId: string) => void;
}

function Files({ assets, onPickAsset }: { assets: ReadyToSchedule['assets']; onPickAsset: (id: string) => void }) {
  return (
    <ul className="grid grid-cols-4 gap-2 lg:grid-cols-3">
      {assets.map((asset) => (
        <li key={asset.assetId}>
          <button
            type="button"
            draggable
            onDragStart={(event) => event.dataTransfer.setData('text/asset', asset.assetId)}
            onClick={() => onPickAsset(asset.assetId)}
            aria-label={`Schedule ${asset.name ?? asset.kind}`}
            className="relative block aspect-square w-full overflow-hidden rounded-md border border-line bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <MediaThumb media={asset} />
          </button>
        </li>
      ))}
    </ul>
  );
}

const KINDS = [
  { value: 'posts', label: 'Posts' },
  { value: 'reels', label: 'Reels' },
] as const;
type Kind = (typeof KINDS)[number]['value'];

const isReelPost = (post: Post) => post.format === 'reel';
const isReelAsset = (asset: ReadyToSchedule['assets'][number]) => asset.kind === 'video';

export function ReadyTray({ onOpenPost, onPickAsset }: ReadyTrayProps) {
  const ready = useReadyToSchedule();
  const [kind, setKind] = useState<Kind>('posts');
  const reels = kind === 'reels';
  const posts = ready.data?.posts.filter((post) => isReelPost(post) === reels) ?? [];
  const assets = ready.data?.assets.filter((asset) => isReelAsset(asset) === reels) ?? [];
  const count = (wantReels: boolean) =>
    (ready.data?.posts.filter((post) => isReelPost(post) === wantReels).length ?? 0) +
    (ready.data?.assets.filter((asset) => isReelAsset(asset) === wantReels).length ?? 0);
  return (
    <aside aria-labelledby="ready-title" className="flex flex-col gap-3 rounded-md border border-line bg-surface p-3">
      <h2 id="ready-title" className="font-display text-title font-bold">
        Ready to schedule
      </h2>
      <SegmentedControl
        label="Show"
        options={KINDS.map((option) => ({ ...option, label: `${option.label} ${count(option.value === 'reels')}` }))}
        value={kind}
        onChange={setKind}
        className="w-full [&>button]:flex-1 [&>button]:justify-center"
      />
      {ready.isPending ? (
        <Skeleton className="h-thumb w-full" />
      ) : ready.isError ? (
        <Alert tone="danger">We could not load this list.</Alert>
      ) : posts.length + assets.length === 0 ? (
        <p className="text-body text-ink-secondary">
          {reels ? 'No reels waiting to be scheduled.' : 'No posts waiting to be scheduled.'}
        </p>
      ) : (
        <>
          {posts.map((post) => (
            <PostRow key={post.id} post={post} onOpen={onOpenPost} />
          ))}
          <Files assets={assets} onPickAsset={onPickAsset} />
        </>
      )}
    </aside>
  );
}
