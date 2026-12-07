'use client';

import type { Post, PostFormat, PostPlatform, PostStatus } from '@marketpilot/contracts';
import { Button, cn } from '@marketpilot/ui';
import { FORMAT_LABEL, PLATFORM_LABEL, STATUS, STATUS_ICON } from './post-display';

export interface CalendarFilters {
  channel: PostPlatform | 'all';
  format: PostFormat | 'all';
  status: PostStatus | 'all';
}

export const NO_FILTERS: CalendarFilters = { channel: 'all', format: 'all', status: 'all' };

export const activeFilterCount = (filters: CalendarFilters): number =>
  Object.values(filters).filter((value) => value !== 'all').length;

export function applyFilters(posts: Post[], { channel, format, status }: CalendarFilters): Post[] {
  return posts.filter(
    (post) =>
      (channel === 'all' || post.targets.some((target) => target.platform === channel)) &&
      (format === 'all' || post.format === format) &&
      (status === 'all' || post.status === status),
  );
}

const CHIP_TONE = {
  neutral: 'border-line bg-subtle text-ink-secondary',
  info: 'border-line bg-subtle text-ink-secondary',
  success: 'border-line bg-subtle text-ink-secondary',
  warning: 'border-dashed border-warning bg-warning-subtle text-warning',
  danger: 'border-danger bg-danger-subtle text-danger',
} as const;

interface FilterProps {
  posts: Post[];
  filters: CalendarFilters;
  onChange: (filters: CalendarFilters) => void;
}

// One chip per status that exists in the range; pressing the active one shows everything again.
export function StatusChips({ posts, filters, onChange }: FilterProps) {
  const statuses = [...new Set(posts.map((post) => post.status))];
  if (statuses.length === 0) return null;
  return (
    <div role="group" aria-label="Show posts by status" className="flex flex-wrap gap-2">
      {statuses.map((status) => {
        const Icon = STATUS_ICON[status];
        const pressed = filters.status === status;
        return (
          <button
            key={status}
            type="button"
            aria-pressed={pressed}
            onClick={() => onChange({ ...filters, status: pressed ? 'all' : status })}
            className={cn(
              'inline-flex min-h-touch items-center gap-2 rounded-full border px-4 text-label',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              CHIP_TONE[STATUS[status].tone],
              pressed && 'ring-2 ring-ink',
            )}
          >
            <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
            {STATUS[status].label} {posts.filter((post) => post.status === status).length}
          </button>
        );
      })}
    </div>
  );
}

interface ChoiceProps<T extends string> {
  label: string;
  value: T | 'all';
  options: { value: T; label: string }[];
  onChange: (value: T | 'all') => void;
}

function Choices<T extends string>({ label, value, options, onChange }: ChoiceProps<T>) {
  const all = [{ value: 'all' as const, label: 'All' }, ...options];
  return (
    <div className="flex flex-col gap-2">
      <p className="text-label text-ink-secondary">{label}</p>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {all.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-pressed={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              'inline-flex min-h-touch items-center rounded-full border px-4 text-label',
              'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
              option.value === value ? 'border-ink bg-ink text-surface' : 'border-line bg-surface text-ink',
            )}
          >
            {option.label}
          </button>
        ))}
      </div>
    </div>
  );
}

// Only the choices that exist in the visible range are offered, so no chip leads to an empty calendar.
export function FilterPanel({ posts, filters, onChange }: FilterProps) {
  const channels = [...new Set(posts.flatMap((post) => post.targets.map((target) => target.platform)))];
  const formats = [...new Set(posts.map((post) => post.format))];
  const count = activeFilterCount(filters);
  return (
    <div id="calendar-filters" className="flex flex-col gap-4 border-b border-line bg-subtle p-4">
      <Choices
        label="Channel"
        value={filters.channel}
        onChange={(channel) => onChange({ ...filters, channel })}
        options={channels.map((value) => ({ value, label: PLATFORM_LABEL[value] }))}
      />
      <Choices
        label="Type"
        value={filters.format}
        onChange={(format) => onChange({ ...filters, format })}
        options={formats.map((value) => ({ value, label: FORMAT_LABEL[value] }))}
      />
      {count > 0 ? (
        <div>
          <Button variant="ghost" size="sm" onClick={() => onChange(NO_FILTERS)}>
            Clear all
          </Button>
        </div>
      ) : null}
    </div>
  );
}
