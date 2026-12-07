import Link from 'next/link';
import { CalendarPlus } from 'lucide-react';
import { Button } from '@marketpilot/ui';

interface EmptyCalendarProps {
  canEdit: boolean;
  onSchedule: () => void;
}

export function EmptyCalendar({ canEdit, onSchedule }: EmptyCalendarProps) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-md border border-line bg-surface p-6 text-center">
      <CalendarPlus className="size-8 text-ink-tertiary" strokeWidth={1.5} aria-hidden="true" />
      <h2 className="font-display text-title font-bold">Your calendar is empty</h2>
      <p className="max-w-prose text-body text-ink-secondary">
        Schedule a post you already made, or create a new one. Nothing goes out until you approve it.
      </p>
      <div className="flex flex-wrap justify-center gap-2">
        {canEdit ? <Button onClick={onSchedule}>Schedule a post</Button> : null}
        <Button asChild variant="secondary">
          <Link href="/create">Create a post</Link>
        </Button>
        <Button asChild variant="ghost">
          <Link href="/create">See post ideas</Link>
        </Button>
      </div>
    </div>
  );
}
