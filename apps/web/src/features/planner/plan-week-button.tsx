'use client';

import { useState } from 'react';
import { Sparkles } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button, PanelDialog } from '@marketpilot/ui';
import { PlanWeekCard } from './plan-week-card';
import { isPlanning, usePlanner } from './planner-api';

// For page headers. It opens the planner card first, so nobody starts weekly spending
// without reading what the button does.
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
      {open ? (
        <PanelDialog title={t('title')} showTitle={false} onClose={() => setOpen(false)}>
          <div className="p-4 md:p-6">
            <PlanWeekCard />
          </div>
        </PanelDialog>
      ) : null}
    </>
  );
}
