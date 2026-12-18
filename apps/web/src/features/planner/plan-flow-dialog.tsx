'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Alert, PanelDialog, Skeleton } from '@marketpilot/ui';
import { PlanReview } from './plan-review';
import { PlanSettingsFooter, PlanSettingsForm } from './plan-settings-form';
import { DraftProgressView, IdeaProgressView, PlanOutcome } from './plan-status-views';
import { isPlanning, usePlanCommand, usePlanner } from './planner-api';

const SETTINGS_FORM_ID = 'plan-settings-form';

// The server always sends the brand's today; this is only for a server that predates the field.
const utcToday = () => new Date().toISOString().slice(0, 10);

// The one place a plan is made, in order: settings, ideas being written, review, drafts being made,
// and the outcome. The screen follows the server's state, so a finished or failed plan is shown with its reason.
export function PlanFlowDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations('dashboard.planner');
  const query = usePlanner();
  const command = usePlanCommand();
  const planner = query.data;
  const run = planner?.run ?? null;
  const review = planner?.review ?? null;
  // The outcome of a finished plan stays on screen until the owner asks to plan again; this remembers which one.
  const [planAgainAfter, setPlanAgainAfter] = useState<string | null>(null);
  const planningNow = isPlanning(planner);
  const settingsView = !query.isPending && !query.isError && !review && !planningNow && (!run || planAgainAfter === run.id);

  return (
    <PanelDialog
      title={t('title')}
      showTitle={false}
      onClose={onClose}
      wide
      compact
      footer={settingsView ? <PlanSettingsFooter formId={SETTINGS_FORM_ID} command={command} /> : undefined}
    >
      {query.isPending ? (
        <div className="p-5">
          <Skeleton className="h-tile w-full" />
        </div>
      ) : query.isError ? (
        <div className="p-5">
          <Alert tone="danger">{t('error')}</Alert>
        </div>
      ) : review?.status === 'building' ? (
        <IdeaProgressView
          progress={review.progress}
          busy={command.isPending}
          onCancel={() => command.mutate({ type: 'cancel', planId: review.id, version: review.version })}
        />
      ) : review ? (
        <div className="p-5">
          <PlanReview review={review} />
        </div>
      ) : planningNow && run ? (
        <DraftProgressView run={run} />
      ) : settingsView ? (
        <PlanSettingsForm formId={SETTINGS_FORM_ID} command={command} today={planner?.today ?? utcToday()} />
      ) : run ? (
        <PlanOutcome run={run} onPlanAgain={() => setPlanAgainAfter(run.id)} onClose={onClose} />
      ) : null}
    </PanelDialog>
  );
}
