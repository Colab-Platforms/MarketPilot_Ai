'use client';

import { useEffect, useId, useRef, type MouseEvent, type ReactNode } from 'react';
import { cn } from '../lib/cn';

interface PanelDialogProps {
  onClose: () => void;
  title: string;
  description?: ReactNode;
  leading?: ReactNode;
  actions?: ReactNode;
  footer?: ReactNode;
  // The wide layout is for dialogs with media beside details; hiding the title leaves it to screen readers.
  wide?: boolean;
  // Caps the height at the compact limit so the body scrolls instead of the dialog growing.
  compact?: boolean;
  showTitle?: boolean;
  children: ReactNode;
}

// A tall modal on the native <dialog>: header and footer stay put, only the body scrolls.
// Mounted only while open.
export function PanelDialog({ onClose, title, description, leading, actions, footer, wide = false, compact = false, showTitle = true, children }: PanelDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
  }, []);

  function onClick(event: MouseEvent<HTMLDialogElement>) {
    if (event.target === event.currentTarget) onClose();
  }

  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={onClick}
      className={cn(
        wide ? 'max-w-dialog' : 'max-w-tour',
        compact && 'max-h-dialog-compact',
        'w-full flex-col overflow-hidden rounded-lg border border-line bg-surface p-0 text-ink shadow-3 open:flex',
        'backdrop:bg-ink backdrop:opacity-20',
      )}
    >
      <header className="flex shrink-0 flex-wrap items-center gap-3 border-b border-line px-4 py-3 md:px-6">
        {leading}
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className={showTitle ? 'truncate text-title' : 'sr-only'}>
            {title}
          </h2>
          {description ? <p className={showTitle ? 'truncate text-label text-ink-secondary' : 'sr-only'}>{description}</p> : null}
        </div>
        {actions}
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          className={cn(
            'inline-flex h-control w-control shrink-0 items-center justify-center rounded-md text-ink-secondary',
            'transition-colors duration-fast ease-standard hover:bg-subtle hover:text-ink',
            'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
          )}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" className="size-5" aria-hidden="true">
            <path d="M18 6 6 18M6 6l12 12" />
          </svg>
        </button>
      </header>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">{children}</div>
      {footer ? <footer className="shrink-0 border-t border-line px-4 py-3 md:px-6">{footer}</footer> : null}
    </dialog>
  );
}
