'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ChevronRight, Clapperboard, Play } from 'lucide-react';
import { useState } from 'react';
import type { CreateReelInput, DailyIdea, ReelPrefill, ReelSummary } from '@marketpilot/contracts';
import { Alert, Skeleton, cn } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';
import { useProducts } from '@/features/profile/profile-api';
import { CreateHeader } from '@/features/studio/create-tabs';
import type { IdeaSeed } from '@/features/studio/idea-seed';
import { IdeasRow } from '@/features/studio/ideas-row';
import { ReelBriefForm } from './reel-brief-form';
import { ReelStatusChip } from './reel-status-chip';
import { useCreateReel, useReels } from './reel-api';

const PLAN_ROLES = new Set(['owner', 'admin', 'manager', 'creator']);
const THUMB_TONES = [
  'bg-accent-subtle text-accent',
  'bg-highlight-subtle text-highlight-text',
  'bg-success-subtle text-success',
];
const when = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });

function PanelSkeleton() {
  return (
    <div
      className="flex flex-col gap-3 rounded-xl border border-line bg-surface p-5"
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">Loading</span>
      <Skeleton className="h-control w-1/2" />
      <Skeleton className="h-tile w-full" />
    </div>
  );
}

function ReelCard({ reel, index }: { reel: ReelSummary; index: number }) {
  const title = reel.title ?? `Reel for ${reel.productName}`;
  return (
    <li>
      <Link
        href={`/create/reels/${reel.id}`}
        aria-label={`Open ${title}`}
        className="flex items-center gap-4 rounded-xl border border-line bg-surface p-3 transition-colors duration-fast ease-standard hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <span
          aria-hidden="true"
          className={cn(
            'flex aspect-story w-12 shrink-0 items-center justify-center rounded-md',
            THUMB_TONES[index % THUMB_TONES.length],
          )}
        >
          <Play className="size-5" strokeWidth={2} fill="currentColor" />
        </span>
        <span className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="truncate text-body font-semibold">{title}</span>
          <span className="truncate text-caption text-ink-tertiary">
            {reel.productName}
            {reel.sceneCount > 0 ? ` · ${reel.sceneCount} scenes` : ''} ·{' '}
            {when.format(new Date(reel.createdAt))}
          </span>
          <span>
            <ReelStatusChip status={reel.status} />
          </span>
        </span>
        <ChevronRight
          className="size-5 shrink-0 text-ink-tertiary"
          strokeWidth={2}
          aria-hidden="true"
        />
      </Link>
    </li>
  );
}

export function ReelsPage() {
  const router = useRouter();
  const role = useAuthStore((state) => state.context?.role);
  const canPlan = role ? PLAN_ROLES.has(role) : false;
  const reels = useReels();
  const products = useProducts(canPlan);
  const create = useCreateReel();
  const [seed, setSeed] = useState<(IdeaSeed<ReelPrefill> & { ideaId: string }) | null>(null);

  function applyIdea(idea: DailyIdea) {
    if (idea.prefill.kind !== 'reel') return;
    setSeed({ id: crypto.randomUUID(), ideaId: idea.id, title: idea.title, prefill: idea.prefill });
    document
      .getElementById('create-settings')
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  const submit = (body: CreateReelInput) =>
    create.mutate(
      { body, idempotencyKey: crypto.randomUUID() },
      { onSuccess: (reel) => router.push(`/create/reels/${reel.id}`) },
    );
  const error = create.error instanceof ApiError ? create.error : null;
  const productList = products.data?.products ?? [];

  function settings() {
    if (!canPlan)
      return (
        <Alert tone="info">
          Your role can view reels but not plan them. Ask an owner or manager.
        </Alert>
      );
    if (reels.data && !reels.data.available)
      return <Alert tone="info">Reel planning is not set up for this workspace yet.</Alert>;
    if (!reels.data || products.isPending) return <PanelSkeleton />;
    if (productList.length === 0) {
      return (
        <Alert tone="info">
          Reels are built around a product.{' '}
          <Link href="/brand#products" className="underline underline-offset-2">
            Add a product to your brand profile
          </Link>{' '}
          first.
        </Alert>
      );
    }
    return (
      <ReelBriefForm
        products={productList}
        defaults={reels.data.defaults}
        submitting={create.isPending}
        error={
          create.isError
            ? (error?.message ?? 'We could not start planning your reel. Try again.')
            : null
        }
        fieldErrors={error?.fields ?? {}}
        onSubmit={submit}
        seed={seed}
        onClearSeed={() => setSeed(null)}
      />
    );
  }

  const list = reels.data?.reels ?? [];

  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-6">
      <CreateHeader description="Short product reels. Start from an idea, then shape the storyboard scene by scene." />

      <IdeasRow
        kind="reel"
        canUse={canPlan && Boolean(reels.data?.available) && productList.length > 0}
        pickedId={seed?.ideaId ?? null}
        onUse={applyIdea}
      />

      <div className="grid grid-cols-1 items-start gap-6 lg:grid-cols-12">
        <div id="create-settings" className="scroll-mt-24 lg:col-span-5 xl:col-span-4">
          {settings()}
        </div>

        <section
          aria-labelledby="your-reels"
          className="flex min-w-0 flex-col gap-4 lg:col-span-7 xl:col-span-8"
        >
          <div className="flex items-baseline gap-2">
            <h2 id="your-reels" className="font-display text-title font-bold">
              Your reels
            </h2>
            {list.length > 0 ? (
              <span className="text-body text-ink-tertiary">{list.length}</span>
            ) : null}
          </div>
          {reels.isPending ? (
            <PanelSkeleton />
          ) : reels.isError ? (
            <Alert tone="danger">
              We could not load your reels.{' '}
              <button
                type="button"
                className="underline underline-offset-2"
                onClick={() => void reels.refetch()}
              >
                Try again
              </button>
            </Alert>
          ) : list.length === 0 ? (
            <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-strong bg-surface px-6 py-16 text-center">
              <span
                aria-hidden="true"
                className="flex size-12 items-center justify-center rounded-full bg-accent-subtle text-accent"
              >
                <Clapperboard className="size-6" strokeWidth={2} />
              </span>
              <span className="text-heading">Your reels will show up here</span>
              <span className="max-w-prose text-body text-ink-secondary">
                Pick a product and a goal, then press Write my reel. You get three ideas to choose
                from.
              </span>
            </div>
          ) : (
            <ul className="grid list-none grid-cols-1 gap-3 p-0 xl:grid-cols-2">
              {list.map((reel, i) => (
                <ReelCard key={reel.id} reel={reel} index={i} />
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
