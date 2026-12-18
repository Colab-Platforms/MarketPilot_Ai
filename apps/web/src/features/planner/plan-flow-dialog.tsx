'use client';

import { useTranslations } from 'next-intl';
import { Alert, PanelDialog, Skeleton } from '@marketpilot/ui';
import { PlanReview } from './plan-review';
import { PlanSettingsFooter, PlanSettingsForm } from './plan-settings-form';
import { isPlanning, usePlanCommand, usePlanner } from './planner-api';

const SETTINGS_FORM_ID = 'plan-settings-form';

// The one place a plan is made: settings, then the review, then the drafts being made.
// The header button and the card both open it, so the flow is the same from either.
export function PlanFlowDialog({ onClose }: { onClose: () => void }) {
  const t = useTranslations('dashboard.planner');
  const query = usePlanner();
  const command = usePlanCommand();
  const planner = query.data;
  const run = planner?.run;
  const settingsView = !query.isPending && !query.isError && !planner?.review && !isPlanning(planner);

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
      ) : planner?.review?.status === 'building' ? (
        <p role="status" className="p-5 text-body font-semibold">{t('building')}</p>
      ) : planner?.review ? (
        <div className="p-5">
          <PlanReview review={planner.review} />
        </div>
      ) : isPlanning(planner) && run ? (
        <p role="status" className="p-5 text-body font-semibold">
          {run.total === 0 ? t('writingIdeas') : t('drafting', { drafted: run.drafted, total: run.total })}
        </p>
      ) : (
        <PlanSettingsForm formId={SETTINGS_FORM_ID} command={command} />
      )}
    </PanelDialog>
  );
}
