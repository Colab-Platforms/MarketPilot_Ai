'use client';

import Link from 'next/link';
import { ArrowRight, Lightbulb, X } from 'lucide-react';
import { addDays } from './dates';

// First week from this one onward in which nothing is planned, or null when every loaded week has a post.
export function firstEmptyWeek(monday: string, lastDay: string, postDays: Set<string>): string | null {
  for (let start = monday; start <= lastDay; start = addDays(start, 7)) {
    const hasPost = Array.from({ length: 7 }, (_, i) => addDays(start, i)).some((day) => postDays.has(day));
    if (!hasPost) return start;
  }
  return null;
}

interface EmptyWeekHintProps {
  rangeLabel: string;
  onDismiss: () => void;
}

export function EmptyWeekHint({ rangeLabel, onDismiss }: EmptyWeekHintProps) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-md border border-line bg-info-subtle p-4">
      <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-md bg-surface">
        <Lightbulb className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <p className="min-w-0 flex-1 text-body">
        <strong className="font-semibold">{rangeLabel} has nothing planned.</strong> One or two posts that week keeps you visible.
      </p>
      <Link href="/create" className="inline-flex items-center gap-2 text-label underline-offset-2 hover:underline">
        See post ideas
        <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </Link>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss"
        className="inline-flex size-8 items-center justify-center rounded-md hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <X className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </button>
    </div>
  );
}
