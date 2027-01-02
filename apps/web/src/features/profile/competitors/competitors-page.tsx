'use client';

import { useTranslations } from 'next-intl';
import { Card } from '@marketpilot/ui';
import { PageHeader } from '@/components/page-header';
import { TrackingSection } from '@/features/research/tracking-section';
import { useAuthStore } from '@/lib/auth-store';
import { CompetitorList } from './competitor-list';

const EDIT_ROLES = new Set(['owner', 'admin', 'manager']);

export function CompetitorsPage() {
  const t = useTranslations('shell.pages.competitors');
  const role = useAuthStore((state) => state.context?.role);
  const canEdit = role ? EDIT_ROLES.has(role) : false;
  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-6">
      <PageHeader size="large" title={t('title')} description={t('description')} />
      <TrackingSection canEdit={canEdit} />
      <Card>
        <CompetitorList canEdit={canEdit} />
      </Card>
    </div>
  );
}
