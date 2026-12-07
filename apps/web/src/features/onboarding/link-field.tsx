import { useId } from 'react';
import { Check, Link2, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { classifyLink, type LinkKind } from '@marketpilot/contracts';
import { cn } from '@marketpilot/ui';

// A key under `onboarding.link.kinds`.
export function linkKindOf(kind: LinkKind | null): string | null {
  if (!kind) return null;
  if (kind.kind === 'website') return 'website';
  if (kind.kind === 'maps') return 'maps';
  return KNOWN_PROVIDERS.includes(kind.provider) ? kind.provider : 'social';
}

const KNOWN_PROVIDERS = ['instagram', 'facebook', 'youtube', 'linkedin', 'x', 'tiktok', 'pinterest', 'whatsapp'];

interface LinkFieldProps {
  label: string;
  value: string;
  placeholder?: string;
  error?: string;
  autoFocus?: boolean;
  onChange: (value: string) => void;
  onRemove?: () => void;
}

// A link box with a live "Instagram page found" hint, as in the setup design.
export function LinkField({ label, value, placeholder, error, autoFocus, onChange, onRemove }: LinkFieldProps) {
  const t = useTranslations('onboarding.link');
  const id = useId();
  const foundKind = linkKindOf(classifyLink(value));
  const found = foundKind ? t(`kinds.${foundKind}` as 'kinds.website') : null;
  const messageId = `${id}-message`;
  return (
    <div className="flex flex-col gap-2">
      <label htmlFor={id} className="text-body font-medium">
        {label}
      </label>
      <div
        className={cn(
          'flex h-control-lg items-center gap-3 rounded-lg border bg-surface pl-4',
          'focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 focus-within:ring-offset-canvas',
          error ? 'border-danger' : 'border-line-strong',
          onRemove ? 'pr-1' : 'pr-4',
        )}
      >
        <Link2 className="size-5 shrink-0 text-ink-tertiary" strokeWidth={2} aria-hidden="true" />
        <input
          id={id}
          type="url"
          inputMode="url"
          autoComplete="url"
          value={value}
          placeholder={placeholder}
          autoFocus={autoFocus}
          aria-invalid={error ? true : undefined}
          aria-describedby={error || found ? messageId : undefined}
          onChange={(event) => onChange(event.target.value)}
          className="h-control min-w-0 flex-1 bg-transparent text-lead text-ink outline-none placeholder:text-ink-tertiary"
        />
        {onRemove ? (
          <button
            type="button"
            onClick={onRemove}
            aria-label={t('remove', { label: label.toLowerCase() })}
            className="flex size-12 items-center justify-center rounded-md text-ink-tertiary hover:text-ink focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <X className="size-5" strokeWidth={2.2} aria-hidden="true" />
          </button>
        ) : null}
      </div>
      {error ? (
        <p id={messageId} role="alert" className="text-body text-danger">
          {error}
        </p>
      ) : found ? (
        <p id={messageId} className="flex items-center gap-2 text-body font-medium text-success">
          <Check className="size-4" strokeWidth={2.4} aria-hidden="true" />
          {t('found', { kind: found })}
        </p>
      ) : null}
    </div>
  );
}
