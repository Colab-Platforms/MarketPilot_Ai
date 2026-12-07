'use client';

import { useTranslations } from 'next-intl';
import { useEffect, useId, useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Check, ChevronDown, Search, type LucideIcon } from 'lucide-react';
import { Switch, cn } from '@marketpilot/ui';

interface SettingsPanelProps {
  title: string;
  description: string;
  onReset?: () => void;
  onSubmit: () => void;
  // The bottom bar: a note on cost or what happens next, and the main button.
  note?: ReactNode;
  action: ReactNode;
  children: ReactNode;
}

// The left side of Create: settings in groups of rows that open one at a time.
export function SettingsPanel({
  title,
  description,
  onReset,
  onSubmit,
  note,
  action,
  children,
}: SettingsPanelProps) {
  const t = useTranslations('create.settings');
  const titleId = useId();
  function submit(event: FormEvent) {
    event.preventDefault();
    onSubmit();
  }
  return (
    <section
      aria-labelledby={titleId}
      // No overflow clipping: a floating picker must be able to extend past the panel.
      className="flex min-w-0 flex-col rounded-xl border border-line bg-surface lg:sticky lg:top-24"
    >
      <div className="flex items-start gap-3 border-b border-line px-5 py-4">
        <div className="flex min-w-0 flex-1 flex-col gap-0.5">
          <h2 id={titleId} className="text-heading">
            {title}
          </h2>
          <span className="text-body text-ink-tertiary">{description}</span>
        </div>
        {onReset ? (
          <button
            type="button"
            onClick={onReset}
            className="-my-2 min-h-touch shrink-0 rounded-md px-2 text-body font-semibold text-accent hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            {t('reset')}
          </button>
        ) : null}
      </div>
      <form onSubmit={submit} noValidate className="flex flex-col">
        <div className="flex flex-col gap-4 px-3 py-4">{children}</div>
        <div className="flex flex-col gap-3 rounded-b-xl border-t border-line bg-subtle px-5 py-4">
          {note ? <span className="text-caption text-ink-secondary">{note}</span> : null}
          {action}
        </div>
      </form>
    </section>
  );
}

export function SettingsGroup({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div role="group" aria-label={label} className="flex flex-col gap-1">
      <span className="px-2 pb-1 text-caption font-semibold uppercase tracking-wide text-ink-tertiary">
        {label}
      </span>
      {children}
    </div>
  );
}

interface SettingRowProps {
  icon: LucideIcon;
  label: string;
  value: string;
  // Muted when the value is a default rather than the owner's choice.
  placeholder?: boolean;
  error?: string;
  open: boolean;
  onToggle: () => void;
  // Long pickers, such as a product catalogue, float over the panel instead of stretching it.
  floating?: boolean;
  children: ReactNode;
}

// One setting: its current value, and an editor that opens in place or floats below the row.
export function SettingRow({
  icon: Icon,
  label,
  value,
  placeholder,
  error,
  open,
  onToggle,
  floating = false,
  children,
}: SettingRowProps) {
  const panelId = useId();
  const rootRef = useRef<HTMLDivElement>(null);

  // A floating picker closes on Escape or a click anywhere outside it, like any dropdown.
  useEffect(() => {
    if (!floating || !open) return;
    const onPointer = (event: PointerEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) onToggle();
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      onToggle();
      rootRef.current?.querySelector<HTMLButtonElement>('button[aria-expanded]')?.focus();
    };
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [floating, open, onToggle]);

  return (
    <div ref={rootRef} className={cn('rounded-lg', floating ? 'relative' : open && 'bg-canvas')}>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panelId}
        onClick={onToggle}
        className="flex min-h-touch w-full items-center gap-3 rounded-lg px-2 py-2 text-left hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
      >
        <Icon className="size-5 shrink-0 text-ink-secondary" strokeWidth={2} aria-hidden="true" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-body font-semibold">{label}</span>
          <span
            className={cn(
              'truncate text-caption',
              error ? 'text-danger' : placeholder ? 'text-ink-tertiary' : 'text-ink-secondary',
            )}
          >
            {error ?? value}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'size-5 shrink-0 text-ink-tertiary transition-transform duration-fast',
            open && 'rotate-180',
          )}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>
      {open ? (
        <div
          id={panelId}
          className={cn(
            'flex flex-col gap-3',
            floating
              ? 'absolute inset-x-0 top-full z-30 mt-1 rounded-lg border border-line bg-surface p-2 shadow-3'
              : 'px-2 pb-3 pt-1',
          )}
        >
          {children}
        </div>
      ) : null}
    </div>
  );
}

// An on/off setting that needs no editor.
export function SettingSwitch({
  icon: Icon,
  label,
  value,
  checked,
  onChange,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  checked: boolean;
  onChange: (checked: boolean) => void;
}) {
  const labelId = useId();
  return (
    <div className="flex min-h-touch items-center gap-3 px-2 py-2">
      <Icon className="size-5 shrink-0 text-ink-secondary" strokeWidth={2} aria-hidden="true" />
      <span id={labelId} className="flex min-w-0 flex-1 flex-col">
        <span className="text-body font-semibold">{label}</span>
        <span className="truncate text-caption text-ink-secondary">{value}</span>
      </span>
      <Switch aria-labelledby={labelId} checked={checked} onCheckedChange={onChange} />
    </div>
  );
}

// Longer lists, such as a full product catalogue, get a search box.
const SEARCH_FROM = 6;

export interface ChoiceItem<T extends string> {
  value: T;
  label: string;
  hint?: string;
}

// A short list to pick one from, with a line of explanation under each choice.
export function ChoiceList<T extends string>({
  label,
  items,
  value,
  onChange,
}: {
  label: string;
  items: readonly ChoiceItem<T>[];
  value: T;
  onChange: (value: T) => void;
}) {
  const t = useTranslations('create.settings');
  const [query, setQuery] = useState('');
  const searchable = items.length > SEARCH_FROM;
  const needle = query.trim().toLowerCase();
  const shown = needle
    ? items.filter((item) => `${item.label} ${item.hint ?? ''}`.toLowerCase().includes(needle))
    : items;

  return (
    <div className="flex flex-col gap-2">
      {searchable ? (
        <label className="flex min-h-touch items-center gap-2 rounded-md border border-line-strong bg-surface px-3 focus-within:ring-2 focus-within:ring-accent">
          <Search
            className="size-4 shrink-0 text-ink-tertiary"
            strokeWidth={2}
            aria-hidden="true"
          />
          <input
            type="search"
            aria-label={t('search', { label: label.toLowerCase() })}
            placeholder={t('search', { label: label.toLowerCase() })}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="h-control min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-tertiary"
          />
        </label>
      ) : null}
      <div
        role="radiogroup"
        aria-label={label}
        className="flex max-h-preview flex-col gap-1 overflow-y-auto"
      >
        {shown.length === 0 ? (
          <p role="status" className="px-1 py-2 text-body text-ink-secondary">
            {t('noMatch', { query: query.trim() })}
          </p>
        ) : null}
        {shown.map((item) => {
          const on = item.value === value;
          return (
            <button
              key={item.value}
              type="button"
              role="radio"
              aria-checked={on}
              onClick={() => onChange(item.value)}
              className={cn(
                // shrink-0: in a scrolling column, rows would otherwise be squeezed to fit and overlap.
                'flex min-h-touch shrink-0 items-center gap-3 rounded-md border px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                on ? 'border-accent bg-accent-subtle' : 'border-line bg-surface hover:bg-subtle',
              )}
            >
              <span className="flex min-w-0 flex-1 flex-col">
                <span className={cn('text-body', on ? 'font-semibold text-accent' : 'font-medium')}>
                  {item.label}
                </span>
                {item.hint ? (
                  <span className="text-caption text-ink-secondary">{item.hint}</span>
                ) : null}
              </span>
              {on ? (
                <Check
                  className="size-4 shrink-0 text-accent"
                  strokeWidth={2.6}
                  aria-hidden="true"
                />
              ) : null}
            </button>
          );
        })}
      </div>
    </div>
  );
}
