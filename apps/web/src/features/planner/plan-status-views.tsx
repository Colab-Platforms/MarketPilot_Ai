'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import type { PlanProgress, PlanRun } from '@marketpilot/contracts';
import { Alert, Button, Progress } from '@marketpilot/ui';
import { calendarHref, dayLabel } from './plan-format';

// Ideas are being written for the plan's days: how many posts have theirs, and the post now in progress.
export function IdeaProgressView({ progress, onCancel, busy }: { progress: PlanProgress | null; onCancel: () => void; busy: boolean }) {
  const t = useTranslations('dashboard.planner');
  if (!progress) return <p role="status" className="p-5 text-body font-semibold">{t('building')}</p>;
  const label = t('ideasProgress', { done: progress.done, total: progress.total });
  return (
    <div role="status" className="flex flex-col gap-4 p-5">
      <p className="text-heading">{label}</p>
      <Progress value={progress.done} max={progress.total} label={label} />
      {progress.day && progress.time ? (
        <p className="text-caption text-ink-secondary">{t('nowOn', { day: dayLabel(progress.day), time: progress.time })}</p>
      ) : null}
      <div className="flex justify-end">
        <Button variant="ghost" disabled={busy} onClick={onCancel}>
          {t('cancelWhileBuilding')}
        </Button>
      </div>
    </div>
  );
}

// Drafts are being made for the confirmed posts: the pictures and captions, one post at a time.
export function DraftProgressView({ run }: { run: PlanRun }) {
  const t = useTranslations('dashboard.planner');
  const label = t('draftsProgress', { done: run.drafted, total: run.total });
  return (
    <div role="status" className="flex flex-col gap-4 p-5">
      <p className="text-heading">{label}</p>
      <Progress value={run.drafted} max={run.total} label={label} />
      {run.current ? <p className="text-caption text-ink-secondary">{t('nowOn', { day: dayLabel(run.current.day), time: run.current.time })}</p> : null}
    </div>
  );
}

// The end of a plan: its drafts are in the Calendar, or it failed with the reason it gave.
export function PlanOutcome({ run, onPlanAgain, onClose }: { run: PlanRun; onPlanAgain: () => void; onClose: () => void }) {
  const t = useTranslations('dashboard.planner');
  if (run.status === 'ready') {
    return (
      <div className="flex flex-col gap-4 p-5">
        <p className="text-heading">{t('draftsSaved', { count: run.drafted })}</p>
        {run.failed > 0 ? <Alert tone="warning">{t('someFailed', { count: run.failed })}</Alert> : null}
        <div className="flex flex-wrap justify-end gap-2">
          <Button variant="ghost" onClick={onPlanAgain}>
            {t('planAgain')}
          </Button>
          <Button asChild>
            <Link href={calendarHref(run.from)} onClick={onClose}>
              {t('viewCalendar')}
            </Link>
          </Button>
        </div>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4 p-5">
      <Alert tone="danger" title={t('failedTitle')}>
        {run.message ?? t('failedHelp')}
      </Alert>
      <p className="text-caption text-ink-tertiary">{t('failedHelp')}</p>
      <div className="flex justify-end">
        <Button onClick={onPlanAgain}>{t('planAgain')}</Button>
      </div>
    </div>
  );
}
