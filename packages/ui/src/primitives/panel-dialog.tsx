'use client';

import { useEffect, useId, useRef, type KeyboardEvent, type MouseEvent, type ReactNode, type SyntheticEvent } from 'react';
import { cn } from '../lib/cn';
import { useDesktopDock } from './use-desktop-dock';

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
  // Opt-in, desktop only: the dialog covers the app beside the Copilot panel instead of blocking everything.
  docked?: boolean;
  // Where a docked dialog ends on the right: the screen edge, or the edge of the Copilot panel when it is open.
  dockedInset?: 'edge' | 'panel';
  // The Copilot panel is open above this dialog. The dialog then stays open (not in the top layer, so the Copilot
  // can sit above it), keeps its own backdrop under the Copilot, and its form stays mounted.
  behindCopilot?: boolean;
  children: ReactNode;
}

const FOCUSABLE =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

const DOCKED_LAYOUT = 'lg:fixed lg:inset-y-0 lg:left-0 lg:z-40 lg:m-0 lg:h-full lg:max-h-none lg:max-w-none lg:w-auto lg:rounded-none lg:border-0 lg:shadow-none';
const DOCKED_RIGHT = { edge: 'lg:right-0', panel: 'lg:right-panel' } as const;

// A tall modal on the native <dialog>: header and footer stay put, only the body scrolls.
// Mounted only while open. A docked dialog is non-modal on desktop, so the Copilot stays usable beside it.
export function PanelDialog({
  onClose,
  title,
  description,
  leading,
  actions,
  footer,
  wide = false,
  compact = false,
  showTitle = true,
  docked = false,
  dockedInset = 'edge',
  behindCopilot = false,
  children,
}: PanelDialogProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const sideBySide = useDesktopDock(docked);
  const layered = behindCopilot && !sideBySide;

  // Closing goes through onClose only. The dialog is re-opened when its layer changes, so the native close event
  // is never used to close the editor.
  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (dialog.open) dialog.close();
    if (layered) {
      dialog.show();
      return;
    }
    if (!sideBySide) {
      dialog.showModal();
      return;
    }
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    dialog.show();
    bodyRef.current?.querySelector<HTMLElement>(FOCUSABLE)?.focus();
    return () => {
      if (opener?.isConnected) opener.focus();
    };
  }, [sideBySide, layered]);

  function onClick(event: MouseEvent<HTMLDialogElement>) {
    if (!sideBySide && !layered && event.target === event.currentTarget) onClose();
  }

  // A modal closes on Escape natively, reported as cancel. It is routed to onClose so the caller decides what closes.
  function onCancel(event: SyntheticEvent<HTMLDialogElement>) {
    event.preventDefault();
    onClose();
  }

  // A docked or layered dialog is not modal, so it handles Escape itself.
  function onKeyDown(event: KeyboardEvent<HTMLDialogElement>) {
    if ((sideBySide || layered) && event.key === 'Escape') {
      event.preventDefault();
      onClose();
    }
  }

  return (
    <>
      {layered ? <div aria-hidden="true" className="fixed inset-0 z-40 bg-ink opacity-20" /> : null}
      <dialog
        ref={ref}
        aria-labelledby={titleId}
        onCancel={onCancel}
        onClick={onClick}
        onKeyDown={onKeyDown}
        className={cn(
          wide ? 'max-w-dialog' : 'max-w-tour',
          compact && 'max-h-dialog-compact',
          'w-full flex-col overflow-hidden rounded-lg border border-line bg-surface p-0 text-ink shadow-3 open:flex',
          'backdrop:bg-ink backdrop:opacity-20',
          layered && 'fixed inset-0 z-40 m-auto h-fit',
          sideBySide && cn(DOCKED_LAYOUT, DOCKED_RIGHT[dockedInset]),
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
        <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
          {children}
        </div>
        {footer ? <footer className="shrink-0 border-t border-line px-4 py-3 md:px-6">{footer}</footer> : null}
      </dialog>
    </>
  );
}
