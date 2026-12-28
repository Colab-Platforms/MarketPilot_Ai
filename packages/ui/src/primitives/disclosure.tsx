'use client';

import { useId, useState, type ReactNode } from 'react';
import { cn } from '../lib/cn';

interface DisclosureProps {
  title: string;
  description?: string;
  icon?: ReactNode;
  defaultOpen?: boolean;
  className?: string;
  children: ReactNode;
}

// A section that opens and closes. The header is a real button with aria-expanded, so keyboard and screen readers
// get the state. The body is not rendered while closed, so closed sections hold no inputs.
export function Disclosure({ title, description, icon, defaultOpen = false, className, children }: DisclosureProps) {
  const [open, setOpen] = useState(defaultOpen);
  const bodyId = useId();
  return (
    <section className={cn('rounded-xl border border-line bg-subtle', className)}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={() => setOpen((value) => !value)}
        className="flex w-full min-h-touch items-center gap-3 rounded-xl px-4 py-3 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        {icon ? <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-accent-subtle text-accent">{icon}</span> : null}
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-body font-semibold text-ink">{title}</span>
          {description ? <span className="text-caption text-ink-secondary">{description}</span> : null}
        </span>
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
          className={cn('size-4 shrink-0 text-ink-secondary transition-transform duration-fast', open && 'rotate-180')}
        >
          <path d="m6 9 6 6 6-6" />
        </svg>
      </button>
      {open ? (
        <div id={bodyId} className="border-t border-line px-4 pb-4 pt-3">
          {children}
        </div>
      ) : null}
    </section>
  );
}
