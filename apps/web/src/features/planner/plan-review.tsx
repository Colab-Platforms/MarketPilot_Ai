'use client';

import { useTranslations } from 'next-intl';
import type { PlanItem, PlanReview as Review, UpdatePlanItem } from '@marketpilot/contracts';
import { Alert, Button, Field, Input, Select, cn } from '@marketpilot/ui';
import { dayLabel } from './plan-format';
import { usePlanOptions } from './plan-settings-form';
import { usePlanCommand } from './planner-api';

// The value of the product menu for a post with no product.
const NO_PRODUCT = '__none__';

// Posts grouped by day, each day in time order. The order of the list is the order of the calendar.
function byDay(items: PlanItem[]): [string, PlanItem[]][] {
  const groups = new Map<string, PlanItem[]>();
  for (const item of [...items].sort((a, b) => a.day.localeCompare(b.day) || a.time.localeCompare(b.time))) {
    groups.set(item.day, [...(groups.get(item.day) ?? []), item]);
  }
  return [...groups.entries()];
}

// Two posts on one day at one time: the calendar would not know which to show first.
function clashing(items: PlanItem[]): boolean {
  const slots = items.filter((item) => item.status !== 'removed').map((item) => `${item.day} ${item.time}`);
  return new Set(slots).size !== slots.length;
}

// The drafts of a configured plan before anything is made. Changes wait for confirmation; nothing is paid for yet.
export function PlanReview({ review }: { review: Review }) {
  const t = useTranslations('dashboard.planner');
  const command = usePlanCommand();
  const active = review.items.filter((item) => item.status !== 'removed');
  const days = byDay(review.items);
  const busy = command.isPending;
  const hasClash = clashing(review.items);
  const { catalogue } = usePlanOptions();
  const staleIdeas = review.items.some((item) => item.status !== 'removed' && item.needsRegenerate);

  const change = (item: PlanItem, next: Omit<UpdatePlanItem, 'version'>) =>
    command.mutate({ type: 'item', planId: review.id, itemId: item.id, version: review.version, change: next });

  const platformLabel = (platform: string) => (platform === 'facebook' ? t('platformFacebook') : t('platformInstagram'));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-1">
        <p className="text-body text-ink-secondary">{t('reviewHelp')}</p>
        <p className="text-caption text-ink-tertiary">{t('reviewRange', { from: review.from, to: review.to })}</p>
        {active.length > 0 ? <p className="text-caption font-semibold text-ink-secondary">{t('reviewSummary', { count: active.length, days: days.length })}</p> : null}
      </div>
      {review.message ? <Alert tone="warning">{review.message}</Alert> : null}
      {hasClash ? <Alert tone="danger">{t('sameTime')}</Alert> : null}
      {command.isError ? <Alert tone="danger">{command.error.message}</Alert> : null}

      {review.items.length === 0 ? <p className="text-body text-ink-secondary">{t('noItems')}</p> : null}
      <div className="flex max-h-preview flex-col gap-4 overflow-y-auto">
        {days.map(([day, items]) => (
          <section key={day} aria-label={dayLabel(day)} className="flex flex-col gap-2">
            <h3 className="text-label font-semibold text-ink">{dayLabel(day)}</h3>
            <ol className="flex flex-col gap-2">
              {items.map((item) => {
                const removed = item.status === 'removed';
                return (
                  <li key={item.id} className={cn('flex flex-col gap-2 rounded-lg border border-line bg-surface p-3', removed && 'opacity-60')}>
                    <div className="flex min-w-0 flex-col gap-1">
                      <p className={cn('text-body font-semibold', removed && 'line-through')}>{item.title || item.hook}</p>
                      {item.title && item.hook ? <p className="line-clamp-2 text-caption text-ink-secondary">{item.hook}</p> : null}
                      {item.slides ? <p className="text-caption text-ink-secondary">{t('carousel', { count: item.slides })}</p> : null}
                      <p className="text-caption text-ink-tertiary">{item.platforms.map(platformLabel).join(' · ')}</p>
                      {item.needsRegenerate && !removed ? <p className="text-caption text-danger">{t('needsRegenerate')}</p> : null}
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
                      <Field label={t('product')}>
                        <Select
                          value={item.productId ?? NO_PRODUCT}
                          disabled={busy || removed}
                          onChange={(event) => change(item, { productId: event.target.value === NO_PRODUCT ? null : event.target.value })}
                        >
                          <option value={NO_PRODUCT}>{t('noProduct')}</option>
                          {catalogue.map((product) => (
                            <option key={product.id} value={product.id}>
                              {product.name}
                            </option>
                          ))}
                        </Select>
                      </Field>
                      {!removed ? (
                        <Button variant="secondary" disabled={busy} onClick={() => change(item, { regenerate: true })}>
                          {t('makeIdeaAgain')}
                        </Button>
                      ) : null}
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
          </section>
        ))}
      </div>

      <div className="flex flex-wrap justify-end gap-2">
        <Button variant="ghost" disabled={busy} onClick={() => command.mutate({ type: 'cancel', planId: review.id, version: review.version })}>
          {t('cancelPlan')}
        </Button>
        <Button loading={busy} disabled={active.length === 0 || hasClash || staleIdeas} onClick={() => command.mutate({ type: 'confirm', planId: review.id, version: review.version })}>
          {t('confirmPlan')}
        </Button>
      </div>
    </div>
  );
}
