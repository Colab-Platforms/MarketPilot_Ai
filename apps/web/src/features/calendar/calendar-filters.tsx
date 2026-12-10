'use client';

import { useTranslations } from 'next-intl';
import type { Post, PostFormat, PostPlatform, PostStatus } from '@marketpilot/contracts';
import { Facebook, Film, Image as ImageIcon, Images, Instagram, ListFilter, type LucideIcon } from 'lucide-react';
import { Button, Popover, PopoverClose, PopoverContent, PopoverTrigger, cn } from '@marketpilot/ui';
import { STATUS_ICON } from './post-display';
import { usePostText } from './post-text';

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

const PLATFORM_ICON: Record<PostPlatform, LucideIcon> = { instagram: Instagram, facebook: Facebook };
const FORMAT_ICON: Record<PostFormat, LucideIcon> = { image: ImageIcon, carousel: Images, reel: Film };

interface FilterProps {
  posts: Post[];
  filters: CalendarFilters;
  onChange: (filters: CalendarFilters) => void;
}

interface Option<T extends string> {
  value: T;
  label: string;
  icon: LucideIcon;
}

interface SectionProps<T extends string> {
  label: string;
  value: T | 'all';
  options: Option<T>[];
  onChange: (value: T | 'all') => void;
}

// Pressing the chosen chip again clears that section.
function Section<T extends string>({ label, value, options, onChange }: SectionProps<T>) {
  if (options.length === 0) return null;
  return (
    <div className="flex flex-col gap-2">
      <p className="text-caption font-semibold uppercase tracking-wide text-ink-tertiary">{label}</p>
      <div role="group" aria-label={label} className="flex flex-wrap gap-2">
        {options.map(({ value: option, label: text, icon: Icon }) => {
          const pressed = option === value;
          return (
            <button
              key={option}
              type="button"
              aria-pressed={pressed}
              onClick={() => onChange(pressed ? 'all' : option)}
              className={cn(
                'inline-flex min-h-touch items-center gap-2 rounded-full border px-4 text-label md:min-h-control',
                'transition-colors duration-fast ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                pressed ? 'border-accent bg-accent-subtle text-accent' : 'border-line-strong bg-surface text-ink hover:bg-subtle',
              )}
            >
              <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
              {text}
            </button>
          );
        })}
      </div>
    </div>
  );
}

// Only the choices that exist in the visible range are offered, so no chip leads to an empty calendar.
export function FilterPopover({ posts, filters, onChange }: FilterProps) {
  const t = useTranslations('calendar.filters');
  const text = usePostText();
  const channels = [...new Set(posts.flatMap((post) => post.targets.map((target) => target.platform)))];
  const formats = [...new Set(posts.map((post) => post.format))];
  const statuses = [...new Set(posts.map((post) => post.status))];
  const count = activeFilterCount(filters);
  const matching = applyFilters(posts, filters).length;
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button variant="secondary" size="lg">
          <ListFilter className="size-4" strokeWidth={1.5} aria-hidden="true" />
          {count > 0 ? t('triggerCount', { count }) : t('trigger')}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="flex w-menu flex-col gap-4">
        <Section
          label={t('channel')}
          value={filters.channel}
          onChange={(channel) => onChange({ ...filters, channel })}
          options={channels.map((value) => ({ value, label: text.platform(value), icon: PLATFORM_ICON[value] }))}
        />
        <Section
          label={t('type')}
          value={filters.format}
          onChange={(format) => onChange({ ...filters, format })}
          options={formats.map((value) => ({ value, label: text.format(value), icon: FORMAT_ICON[value] }))}
        />
        <Section
          label={t('status')}
          value={filters.status}
          onChange={(status) => onChange({ ...filters, status })}
          options={statuses.map((value) => ({ value, label: text.status(value), icon: STATUS_ICON[value] }))}
        />
        <div className="flex items-center justify-between gap-3 border-t border-line pt-4">
          <Button variant="ghost" size="sm" disabled={count === 0} onClick={() => onChange(NO_FILTERS)}>
            {t('clearAll')}
          </Button>
          <PopoverClose asChild>
            <Button size="md">{t('show', { count: matching })}</Button>
          </PopoverClose>
        </div>
      </PopoverContent>
    </Popover>
  );
}
