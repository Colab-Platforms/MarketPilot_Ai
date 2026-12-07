import { Lightbulb, X } from 'lucide-react';
import { useTranslations } from 'next-intl';

// A daily idea chosen with "Use". `id` changes per click, so using the same idea twice re-applies it.
export interface IdeaSeed<P> {
  id: string;
  title: string;
  prefill: P;
}

export function IdeaSeedNote({ title, onClear }: { title: string; onClear?: () => void }) {
  const t = useTranslations('create.seed');
  return (
    <div
      role="status"
      className="mx-2 flex items-center gap-2 rounded-lg bg-accent-subtle py-1 pl-3 pr-1 text-body text-accent"
    >
      <Lightbulb className="size-4 shrink-0" strokeWidth={2} aria-hidden="true" />
      <span className="min-w-0 flex-1 truncate">
        <b className="font-semibold">{t('from')}</b> {title}
      </span>
      {onClear ? (
        <button
          type="button"
          onClick={onClear}
          aria-label={t('stop')}
          className="flex h-control w-control shrink-0 items-center justify-center rounded-md hover:bg-surface focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <X className="size-4" strokeWidth={2} aria-hidden="true" />
        </button>
      ) : null}
    </div>
  );
}
