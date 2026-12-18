'use client';

import { useTranslations } from 'next-intl';
import type { PlanItem, PlanReview as Review, UpdatePlanItem } from '@marketpilot/contracts';
import { Alert, Button, Field, Input, cn } from '@marketpilot/ui';
import { usePlanCommand } from './planner-api';

// The drafts of a configured plan before anything is made. Changes wait for confirmation; nothing is paid for yet.
export function PlanReview({ review }: { review: Review }) {
  const t = useTranslations('dashboard.planner');
  const command = usePlanCommand();
  const active = review.items.filter((item) => item.status !== 'removed');
  const busy = command.isPending;

  const change = (item: PlanItem, next: Omit<UpdatePlanItem, 'version'>) =>
    command.mutate({ type: 'item', planId: review.id, itemId: item.id, version: review.version, change: next });

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-body text-ink-secondary">{t('reviewHelp')}</p>
        <p className="text-caption text-ink-tertiary">{t('reviewRange', { from: review.from, to: review.to })}</p>
      </div>
      {review.message ? <Alert tone="warning">{review.message}</Alert> : null}
      {command.isError ? <Alert tone="danger">{command.error.message}</Alert> : null}

      {review.items.length === 0 ? <p className="text-body text-ink-secondary">{t('noItems')}</p> : null}
      <ol className="flex flex-col gap-2">
        {review.items.map((item) => {
          const removed = item.status === 'removed';
          return (
            <li key={item.id} className={cn('flex flex-col gap-3 rounded-lg border border-line bg-surface p-3', removed && 'opacity-60')}>
              <div className="flex min-w-0 flex-col gap-1">
                <p className={cn('text-heading', removed && 'line-through')}>{item.title || item.hook}</p>
                {item.productName ? <p className="text-caption text-ink-secondary">{item.productName}</p> : null}
              </div>
              <div className="flex flex-wrap items-end gap-3">
                <Field label={t('day')}>
                  <Input
                    type="date"
                    value={item.day}
                    min={review.from}
                    max={review.to}
                    disabled={busy || removed}
                    onChange={(event) => event.target.value && change(item, { day: event.target.value })}
                  />
                </Field>
                <Field label={t('time')}>
                  <Input type="time" value={item.time} disabled={busy || removed} onChange={(event) => event.target.value && change(item, { time: event.target.value })} />
                </Field>
                {removed ? (
                  <Button variant="ghost" disabled={busy} onClick={() => change(item, { removed: false })}>
                    {t('restore')}
                  </Button>
                ) : (
                  <Button variant="ghost" disabled={busy} onClick={() => change(item, { removed: true })}>
                    {t('remove')}
                  </Button>
                )}
              </div>
            </li>
          );
        })}
      </ol>

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={() => command.mutate({ type: 'cancel', planId: review.id, version: review.version })}>
          {t('cancelPlan')}
        </Button>
        <Button loading={busy} disabled={active.length === 0} onClick={() => command.mutate({ type: 'confirm', planId: review.id, version: review.version })}>
          {t('confirmPlan')}
        </Button>
      </div>
    </div>
  );
}
