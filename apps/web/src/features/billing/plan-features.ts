import type { PlanSummary } from '@marketpilot/contracts';

export type FeatureLine =
  | { key: 'competitors' | 'scheduled'; count: number }
  | { key: 'unlimitedScheduled' | 'aiCaptions' | 'analyticsLimited' | 'analyticsAdvanced' | 'ideasOnce' | 'ideasDaily' | 'leadBot' };

// The plan's rules as keys, in the order people compare them. The caller translates them.
export function planFeatureLines(plan: PlanSummary): FeatureLine[] {
  const e = plan.entitlements;
  return [
    { key: 'competitors', count: e.competitors },
    e.scheduledPostsPerMonth === null ? { key: 'unlimitedScheduled' } : { key: 'scheduled', count: e.scheduledPostsPerMonth },
    ...(e.aiCaptions ? [{ key: 'aiCaptions' } as const] : []),
    { key: e.analytics === 'advanced' ? 'analyticsAdvanced' : 'analyticsLimited' },
    { key: e.dailyIdeas === 'daily' ? 'ideasDaily' : 'ideasOnce' },
    ...(e.leadBot ? [{ key: 'leadBot' } as const] : []),
  ];
}
