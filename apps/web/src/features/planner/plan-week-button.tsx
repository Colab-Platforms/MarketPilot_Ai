'use client';

import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button } from '@marketpilot/ui';
import { PlanFlowDialog } from './plan-flow-dialog';
import { isPlanning, usePlanner } from './planner-api';

// For page headers. It opens the plan flow, so nobody starts paid planning without seeing the settings.
export function PlanWeekButton() {
  const t = useTranslations('dashboard.planner');
  const [open, setOpen] = useState(false);
  const planner = usePlanner().data;
  const planning = isPlanning(planner);
  const run = planner?.run;

  if (!planner?.available || (!planner.canManage && !planning)) return null;

  return (
    <>
      <Button variant="secondary" size="lg" aria-haspopup="dialog" onClick={() => setOpen(true)}>
        <Sparkles className="size-4" strokeWidth={1.5} aria-hidden="true" />
        {!planning ? t('planWeek') : run?.total ? t('drafting', { drafted: run.drafted, total: run.total }) : t('writingIdeas')}
      </Button>
      {open ? <PlanFlowDialog onClose={() => setOpen(false)} /> : null}
    </>
  );
}
