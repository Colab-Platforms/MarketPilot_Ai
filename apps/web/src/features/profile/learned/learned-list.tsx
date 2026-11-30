'use client';

import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import type { LearnedPreference } from '@marketpilot/contracts';
import { Alert, Badge, Button, Skeleton } from '@marketpilot/ui';
import { ApiError } from '@/lib/api-client';
import { useKeepLearned, useLearnedPreferences, useRemoveLearned } from './learned-api';

interface LearnedItemProps {
  preference: LearnedPreference;
  canEdit: boolean;
  busy: boolean;
  onKeep: () => void;
  onRemove: () => void;
}

function LearnedItem({ preference, canEdit, busy, onKeep, onRemove }: LearnedItemProps) {
  const { appliesTo, guidance, status, supporting, window } = preference;
  const kept = status === 'kept';
  return (
    <li className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone="accent">{appliesTo}</Badge>
        <Badge tone={kept ? 'success' : 'neutral'}>{kept ? 'Kept' : 'Learning'}</Badge>
      </div>
      <p className="text-body text-ink">{guidance}</p>
      {window > 0 ? (
        <p className="text-caption text-ink-secondary">
          From {supporting} of your last {window} {appliesTo === 'Images' ? 'image ratings' : 'reviews'}.
        </p>
      ) : null}
      {canEdit ? (
        <div className="flex flex-wrap gap-2">
          {!kept ? (
            <Button size="sm" loading={busy} onClick={onKeep} aria-label={`Keep: ${guidance}`}>
              Keep
            </Button>
          ) : null}
          <Button variant="ghost" size="sm" onClick={onRemove} disabled={busy} aria-label={`Remove: ${guidance}`}>
            Remove
          </Button>
        </div>
      ) : null}
    </li>
  );
}

// What the Business Brain learned from the owner's feedback. Each line is already used for new
// content; the owner can keep it for good or remove it, and a removed one is not learned again.
export function LearnedList({ canEdit }: { canEdit: boolean }) {
  const query = useLearnedPreferences();
  const keep = useKeepLearned();
  const remove = useRemoveLearned();
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  if (query.isPending) {
    return (
      <div className="flex flex-col gap-2" role="status" aria-live="polite">
        <span className="sr-only">Loading what we learned</span>
        <Skeleton className="h-control w-full" />
      </div>
    );
  }
  if (query.isError || !query.data) {
    return (
      <Alert tone="danger">
        We could not load what we learned from your feedback.{' '}
        <button type="button" className="underline underline-offset-2" onClick={() => void query.refetch()}>
          Try again
        </button>
      </Alert>
    );
  }

  const act = (id: string, mutation: typeof keep) => {
    setBusy(id);
    setActionError(null);
    mutation.mutate(id, {
      onSettled: () => setBusy(null),
      onError: (e) => setActionError(e instanceof ApiError ? e.message : 'That did not work. Try again.'),
    });
  };
  const { preferences } = query.data;

  return (
    <section aria-labelledby="learned-heading" className="flex flex-col gap-4">
      <div>
        <h3 id="learned-heading" className="flex items-center gap-2 text-heading">
          <Sparkles className="size-4 text-accent" strokeWidth={1.5} aria-hidden="true" />
          Learned from your feedback
        </h3>
        <p className="text-caption text-ink-secondary">
          When the same feedback comes up again and again, we follow it in everything new we make. Remove anything that
          is not right.
        </p>
      </div>
      {actionError ? <Alert tone="danger">{actionError}</Alert> : null}
      {preferences.length > 0 ? (
        <ul className="grid gap-3 md:grid-cols-2">
          {preferences.map((p) => (
            <LearnedItem
              key={p.id}
              preference={p}
              canEdit={canEdit}
              busy={busy === p.id}
              onKeep={() => act(p.id, keep)}
              onRemove={() => act(p.id, remove)}
            />
          ))}
        </ul>
      ) : (
        <p className="text-body text-ink-secondary">
          Nothing yet. Like or dislike the images we make for you, and tell us why when you dislike one. Once the same
          reason comes up a few times, it shows up here.
        </p>
      )}
    </section>
  );
}
