import { cn } from '@marketpilot/ui';
import { CardLink, DashboardCard } from './dashboard-card';
import { ChannelIcon, channelLabel } from './channel-mark';
import type { TopPost } from './dashboard-types';
import { formatNumber, formatPercent } from './format';

const THUMB_TONES = ['bg-success-subtle', 'bg-highlight-subtle', 'bg-tile-navy', 'bg-accent-subtle'];

export function TopPostsCard({ posts, sample, className }: { posts: TopPost[]; sample: boolean; className?: string }) {
  const bestRate = Math.max(...posts.map((p) => p.engagementRate), 0.0001);
  return (
    <DashboardCard
      title="Top posts"
      description="Ranked by people reached"
      sample={sample}
      action={<CardLink href="/analytics">All posts</CardLink>}
      className={className}
    >
      <ol className="flex list-none flex-col p-0">
        {posts.map((post, i) => (
          <li key={post.id} className="flex items-center gap-3 border-t border-line py-3 md:gap-4">
            <span className="w-5 shrink-0 text-center font-display text-title font-bold text-ink-tertiary">{i + 1}</span>
            <span aria-hidden="true" className={cn('size-12 shrink-0 rounded-md', THUMB_TONES[i % THUMB_TONES.length])} />
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="text-body font-semibold">{post.caption}</span>
              <span className="flex items-center gap-2 text-caption text-ink-tertiary">
                <ChannelIcon channel={post.channel} className="size-3" />
                {channelLabel(post.channel)} · {post.format}
              </span>
            </span>
            <span className="flex shrink-0 flex-col items-end gap-1">
              <span className="text-body font-semibold tabular-nums">{formatNumber(post.reach)}</span>
              <span className="flex items-center gap-2 text-caption tabular-nums text-ink-tertiary">
                <span aria-hidden="true" className="hidden h-1 w-12 overflow-hidden rounded-full bg-subtle md:inline-block">
                  <span className="block h-1 bg-accent" style={{ width: `${Math.round((post.engagementRate / bestRate) * 100)}%` }} />
                </span>
                {formatPercent(post.engagementRate)}
                <span className="hidden md:inline">engaged</span>
              </span>
            </span>
          </li>
        ))}
      </ol>
    </DashboardCard>
  );
}
