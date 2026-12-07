import { useMemo } from 'react';
import { useTranslations } from 'next-intl';
import type { DashboardData, DashboardRange } from './dashboard-types';
import { useFormatters } from './format';
import { sampleDashboard } from './sample-dashboard';

// The single swap point: when channels and analytics ship, this becomes a TanStack query
// against the API and the cards stay unchanged.
export function useDashboard(range: DashboardRange): DashboardData {
  const text = useTranslations('dashboard.sample');
  const format = useFormatters();
  return useMemo(() => sampleDashboard(range, text, format), [range, text, format]);
}
