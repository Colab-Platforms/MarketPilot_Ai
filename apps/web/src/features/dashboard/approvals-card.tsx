import Link from 'next/link';
import { Check } from 'lucide-react';
import { Badge, Button, cn } from '@marketpilot/ui';
import { ChannelIcon, channelLabel } from './channel-mark';
import { SampleBadge } from './dashboard-card';
import type { PendingApproval, PostShape } from './dashboard-types';
import { formatWhen } from './format';

// Stand-in previews until drafts carry their generated image.
const PREVIEW_TONES = ['bg-success-subtle text-ink', 'bg-tile-navy text-tile-white', 'bg-highlight-subtle text-ink'];
const SHAPES: Record<PostShape, { ratio: string; name: string; className: string }> = {
  portrait: { ratio: '4:5', name: 'Portrait', className: 'aspect-portrait' },
  square: { ratio: '1:1', name: 'Square', className: 'aspect-square' },
  landscape: { ratio: '1.91:1', name: 'Landscape', className: 'aspect-landscape' },
};

function Preview({ item, index, className }: { item: PendingApproval; index: number; className?: string }) {
  const shape = SHAPES[item.shape];
  return (
    <div
      role="img"
      aria-label={`${shape.name} ${item.format.toLowerCase()} draft, ${shape.ratio}: ${item.headline}`}
      className={cn(
        'relative flex flex-col justify-between overflow-hidden rounded-lg p-4',
        shape.className,
        PREVIEW_TONES[index % PREVIEW_TONES.length],
        className,
      )}
    >
      <span className="self-start rounded-full bg-tile-white px-3 text-caption font-semibold leading-6 text-tile-ink">
        {item.format} · {shape.ratio}
      </span>
      <span className="font-display text-title font-bold">{item.headline}</span>
    </div>
  );
}

function Thumb({ index }: { index: number }) {
  return <span aria-hidden="true" className={cn('size-12 shrink-0 rounded-md', PREVIEW_TONES[index % PREVIEW_TONES.length])} />;
}

interface ApprovalsCardProps {
  approvals: PendingApproval[];
  approved: ReadonlySet<string>;
  onApprove: (id: string, approved: boolean) => void;
  sample: boolean;
  className?: string;
}

export function ApprovalsCard({ approvals, approved, onApprove, sample, className }: ApprovalsCardProps) {
  const waiting = approvals.filter((a) => !approved.has(a.id));
  const featured = waiting[0];
  const rest = approvals.filter((a) => a.id !== featured?.id);
  const landscape = featured?.shape === 'landscape';
  const restLabel = featured ? (waiting.length > 1 ? 'Also waiting' : 'Recently approved') : 'Approved';

  return (
    <section
      id="approve"
      aria-labelledby="approve-title"
      className={cn('flex min-w-0 scroll-mt-24 flex-col gap-5 rounded-xl border border-line bg-surface p-5 md:p-6', className)}
    >
      <div className="flex flex-col gap-0.5">
        <h2 id="approve-title" className="flex flex-wrap items-center gap-2 font-display text-title font-bold">
          Needs your approval
          {waiting.length > 0 ? (
            <Badge tone="warning" className="font-sans font-semibold">
              {waiting.length} waiting
            </Badge>
          ) : null}
          {sample ? <SampleBadge /> : null}
        </h2>
        <p className="text-body text-ink-tertiary">Nothing goes out until you say yes.</p>
      </div>

      {featured ? (
        <article
          aria-label={`Next draft to approve: ${featured.title}`}
          className={cn('flex flex-col gap-5', !landscape && 'md:flex-row md:items-stretch')}
        >
          <Preview
            item={featured}
            index={approvals.indexOf(featured)}
            className={landscape ? 'w-full' : 'w-aside shrink-0 self-center md:self-start'}
          />
          <div className="flex min-w-0 flex-1 flex-col gap-3">
            <span className="flex flex-wrap items-center gap-2 text-body font-semibold text-ink-tertiary">
              <ChannelIcon channel={featured.channel} className="size-4" />
              {channelLabel(featured.channel)} · {formatWhen(featured.proposedFor)}
            </span>
            <span className="text-title font-semibold">{featured.title}</span>
            <span className="flex flex-col gap-1 rounded-lg bg-subtle px-4 py-3">
              <span className="text-caption font-semibold text-ink-tertiary">Caption</span>
              <span className="line-clamp-4 text-body text-ink">{featured.caption}</span>
            </span>
            <span className="mt-auto flex flex-wrap items-center gap-2 pt-1">
              <Button className="min-h-touch flex-1 md:flex-none" onClick={() => onApprove(featured.id, true)}>
                <Check className="size-4" strokeWidth={2.4} aria-hidden="true" />
                Approve
              </Button>
              <Button asChild variant="secondary" className="min-h-touch flex-1 md:flex-none">
                <Link href="/create">Review</Link>
              </Button>
            </span>
          </div>
        </article>
      ) : (
        <div role="status" className="flex items-center gap-4 rounded-lg bg-success-subtle p-6 text-success">
          <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-success text-surface">
            <Check className="size-6" strokeWidth={2.6} aria-hidden="true" />
          </span>
          <span className="flex flex-col">
            <span className="text-heading">All caught up</span>
            <span className="text-body">Every draft is approved and scheduled.</span>
          </span>
        </div>
      )}

      {rest.length > 0 ? (
        <div className="mt-auto flex flex-col">
          <span className="pb-2 text-body font-semibold text-ink-tertiary">{restLabel}</span>
          <ul className="flex list-none flex-col p-0">
            {rest.map((item) => {
              const done = approved.has(item.id);
              return (
                <li key={item.id} className="flex items-center gap-3 border-t border-line py-3">
                  <Thumb index={approvals.indexOf(item)} />
                  <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                    <span className="truncate text-body font-semibold">{item.title}</span>
                    <span className="flex items-center gap-2 text-caption font-medium text-ink-tertiary">
                      <ChannelIcon channel={item.channel} className="size-3" />
                      {formatWhen(item.proposedFor)} · {item.format}
                      {done ? <span className="font-semibold text-success">· Scheduled</span> : null}
                    </span>
                  </span>
                  {done ? (
                    <Button
                      variant="ghost"
                      className="min-h-touch shrink-0 px-3 font-semibold text-accent"
                      aria-label={`Undo approval: ${item.title}`}
                      onClick={() => onApprove(item.id, false)}
                    >
                      Undo
                    </Button>
                  ) : (
                    <Button
                      variant="secondary"
                      className="min-h-touch shrink-0 px-3"
                      aria-label={`Approve: ${item.title}`}
                      onClick={() => onApprove(item.id, true)}
                    >
                      <Check className="size-4" strokeWidth={2.4} aria-hidden="true" />
                      <span className="hidden md:inline">Approve</span>
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        </div>
      ) : null}
    </section>
  );
}
