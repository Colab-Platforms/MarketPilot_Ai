'use client';

import Link from 'next/link';
import { Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PLAN_POSTS_PER_WEEK, type PlanRun } from '@marketpilot/contracts';
import { Alert, Button, Skeleton, cn } from '@marketpilot/ui';
import { isPlanning, usePlanner, usePlannerCommand } from './planner-api';

function Progress({ run }: { run: PlanRun }) {
  const t = useTranslations('dashboard.planner');
  return (
    <p role="status" className="text-body font-semibold">
      {run.total === 0 ? t('writingIdeas') : t('drafting', { drafted: run.drafted, total: run.total })}
    </p>
  );
}

// On Home the button only leads to the Calendar, where the plan is configured. Nothing is created from here.
export function PlanWeekCard({ className }: { className?: string }) {
  const t = useTranslations('dashboard.planner');
  const query = usePlanner();
  const command = usePlannerCommand();
  const shell = cn('flex min-w-0 flex-col gap-3 rounded-xl border border-line bg-surface p-5 md:p-6', className);

  if (query.isPending) {
    return (
      <div className={shell} aria-busy="true">
        <Skeleton className="h-6 w-1/3" />
        <Skeleton className="h-4 w-2/3" />
      </div>
    );
  }
  if (query.isError) {
    return (
      <div className={shell}>
        <Alert tone="danger">{t('error')}</Alert>
      </div>
    );
  }

  const planner = query.data;
  const { run, enabled, canManage } = planner;
  const planning = isPlanning(planner);
  const full = planner.waiting >= PLAN_POSTS_PER_WEEK;
  if (!planner.available || (!canManage && !planning)) return null;

  return (
    <section aria-labelledby="plan-title" className={shell}>
      <div className="flex flex-col gap-3 md:flex-row md:items-center">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <h2 id="plan-title" className="font-display text-title font-bold">
            {t('title')}
          </h2>
          <p className="text-body text-ink-secondary">
            {enabled ? t('on') : t('off', { count: PLAN_POSTS_PER_WEEK })}
          </p>
          {planning && run ? <Progress run={run} /> : null}
          {full && !planning ? <p className="text-body text-ink-tertiary">{t('answerFirst')}</p> : null}
        </div>
        {canManage ? (
          <div className="flex flex-wrap gap-2">
            {enabled ? (
              <Button variant="ghost" className="min-h-touch" disabled={command.isPending} onClick={() => command.mutate(false)}>
                {t('turnOff')}
              </Button>
            ) : null}
            {full ? (
              <Button className="min-h-touch" disabled>
                <Sparkles className="size-4" strokeWidth={2} aria-hidden="true" />
                {t('planWeek')}
              </Button>
            ) : (
              <Button asChild className="min-h-touch">
                <Link href="/calendar">
                  <Sparkles className="size-4" strokeWidth={2} aria-hidden="true" />
                  {t('planWeek')}
                </Link>
              </Button>
            )}
          </div>
        ) : null}
      </div>
      {command.isError ? <Alert tone="danger">{command.error.message}</Alert> : null}
      {!planning && run?.message ? <Alert tone={run.status === 'failed' ? 'danger' : 'warning'}>{run.message}</Alert> : null}
    </section>
  );
}
