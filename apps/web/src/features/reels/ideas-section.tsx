'use client';

import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useTranslations } from 'next-intl';
import type { ReelProject } from '@marketpilot/contracts';
import { Alert, Button, ConfirmDialog, Skeleton } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { IdeaCard } from './idea-card';
import { isWorking, useChooseIdea, useMoreIdeas } from './reel-api';

export function IdeasSection({ reel, compact = false }: { reel: ReelProject; compact?: boolean }) {
  const t = useTranslations('reels.ideas');
  const choose = useChooseIdea(reel.id);
  const more = useMoreIdeas(reel.id);
  const [confirmIdeaId, setConfirmIdeaId] = useState<string | null>(null);
  const busy = isWorking(reel.status) || choose.isPending || more.isPending;
  const error = choose.error ?? more.error;
  const ideas = compact ? reel.ideas.filter((idea) => idea.id !== reel.chosenIdeaId) : reel.ideas;

  const startStoryboard = (ideaId: string) =>
    choose.mutate({ ideaId, idempotencyKey: crypto.randomUUID() });
  // Choosing again replaces a storyboard the owner may have edited, so it asks first.
  const askToChoose = (ideaId: string) =>
    reel.chosenIdeaId ? setConfirmIdeaId(ideaId) : startStoryboard(ideaId);

  return (
    <div className="flex flex-col gap-4">
      {compact ? (
        <ul className="divide-y divide-line">
          {ideas.map((idea) => (
            <li key={idea.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
              <div className="min-w-0">
                <p className="text-label">{idea.title}</p>
                <p className="text-caption text-ink-secondary">{idea.format}</p>
              </div>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                disabled={busy}
                onClick={() => askToChoose(idea.id)}
              >
                {t('tryIdea')}
              </Button>
            </li>
          ))}
        </ul>
      ) : ideas.length > 0 ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {ideas.map((idea) => (
            <IdeaCard
              key={idea.id}
              idea={idea}
              chosen={idea.id === reel.chosenIdeaId}
              choosing={choose.isPending && choose.variables?.ideaId === idea.id}
              onChoose={busy ? null : () => askToChoose(idea.id)}
            />
          ))}
        </div>
      ) : null}

      {reel.status === 'ideating' ? (
        <div className="flex flex-col gap-3" role="status" aria-live="polite">
          <span className="text-body text-ink-secondary">{t('finding')}</span>
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            <Skeleton className="h-tile w-full" />
            <Skeleton className="h-tile w-full" />
          </div>
        </div>
      ) : null}

      {error ? (
        <Alert tone="danger">{error instanceof ApiError ? error.message : t('failed')}</Alert>
      ) : null}

      {reel.canAskForMoreIdeas ? (
        <Button
          variant="secondary"
          className="self-start"
          loading={more.isPending}
          disabled={busy}
          onClick={() => more.mutate(crypto.randomUUID())}
        >
          <RefreshCw className="size-4" strokeWidth={1.5} aria-hidden="true" />
          {reel.ideas.length === 0 ? t('tryAgain') : t('more')}
        </Button>
      ) : null}

      <ConfirmDialog
        open={confirmIdeaId !== null}
        onOpenChange={(open) => !open && setConfirmIdeaId(null)}
        title={t('confirmTitle')}
        description={t('confirmBody')}
        confirmLabel={t('confirmLabel')}
        onConfirm={() => confirmIdeaId && startStoryboard(confirmIdeaId)}
      />
    </div>
  );
}
