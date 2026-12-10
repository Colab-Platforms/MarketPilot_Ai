import type { PostStatus } from '@marketpilot/contracts';
import { cn } from '@marketpilot/ui';
import { STATUS_ICON, STATUS_TONE } from './post-display';
import { usePostText } from './post-text';

const PILL_TONE = {
  neutral: 'border-line bg-subtle text-ink-secondary',
  info: 'border-line bg-subtle text-ink-secondary',
  success: 'border-success bg-success-subtle text-success',
  warning: 'border-dashed border-warning bg-warning-subtle text-warning',
  danger: 'border-danger bg-danger-subtle text-danger',
} as const;

// `overlay` sits on top of a picture, so it is solid white instead of tinted.
export function StatusPill({ status, overlay = false }: { status: PostStatus; overlay?: boolean }) {
  const text = usePostText();
  const Icon = STATUS_ICON[status];
  const tone = STATUS_TONE[status];
  return (
    <span
      className={cn(
        'inline-flex max-w-full shrink-0 items-center gap-1 rounded-full border px-3 py-1 text-caption font-semibold',
        overlay ? cn('border-transparent bg-surface shadow-1', PILL_TONE[tone].split(' ').pop()) : PILL_TONE[tone],
      )}
    >
      <Icon className="size-4 shrink-0" strokeWidth={1.5} aria-hidden="true" />
      <span className="truncate">{text.status(status)}</span>
    </span>
  );
}
