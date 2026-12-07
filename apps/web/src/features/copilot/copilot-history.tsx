'use client';

import { useTranslations } from 'next-intl';
import type { ConversationSummary } from '@marketpilot/contracts';
import { Alert, Button, Skeleton, cn } from '@marketpilot/ui';
import { useFormatters } from '@/features/dashboard/format';

interface CopilotHistoryProps {
  conversations: ConversationSummary[] | undefined;
  failed: boolean;
  activeId: string | null;
  onPick(id: string): void;
  onRetry(): void;
}

export function CopilotHistory({ conversations, failed, activeId, onPick, onRetry }: CopilotHistoryProps) {
  const t = useTranslations('copilot.history');
  const format = useFormatters();
  if (failed) {
    return (
      <Alert tone="danger" title={t('failedTitle')}>
        <Button variant="secondary" size="sm" className="mt-2" onClick={onRetry}>
          {t('tryAgain')}
        </Button>
      </Alert>
    );
  }
  if (!conversations) return <Skeleton className="h-chart-sm w-full" />;
  if (conversations.length === 0) return <p className="text-body text-ink-secondary">{t('none')}</p>;
  return (
    <section aria-label={t('title')} className="flex flex-col gap-2">
      <h3 className="text-label text-ink-secondary">{t('title')}</h3>
      <ul className="flex flex-col gap-2">
        {conversations.map((c) => (
          <li key={c.id}>
            <button
              type="button"
              aria-current={c.id === activeId}
              onClick={() => onPick(c.id)}
              className={cn(
                'flex min-h-touch w-full flex-col items-start rounded-md border px-3 py-2 text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent',
                c.id === activeId ? 'border-accent bg-accent-subtle' : 'border-line hover:bg-subtle',
              )}
            >
              <span className="w-full truncate text-body text-ink">{c.title ?? t('untitled')}</span>
              <span className="text-caption text-ink-tertiary">{`${format.shortDate(new Date(c.lastActivityAt))}, ${format.time(new Date(c.lastActivityAt))}`}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}
