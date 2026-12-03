import type { ProfileSectionState } from '@marketpilot/contracts';

// The profile's 12 sections, read as three plain groups (Home and Brand profile).
export const SECTION_GROUPS = [
  { id: 'about', name: 'About your business', sections: ['basics', 'products', 'audience', 'brand'], bar: 'bg-accent' },
  { id: 'marketing', name: 'Your marketing', sections: ['goals', 'social', 'competitors', 'content'], bar: 'bg-info' },
  { id: 'selling', name: 'Selling and trust', sections: ['sales', 'offers', 'reputation', 'specific'], bar: 'bg-warning' },
] as const;

export type SectionGroup = (typeof SECTION_GROUPS)[number];

export function sectionsOf(group: SectionGroup, sections: ProfileSectionState[]): ProfileSectionState[] {
  return sections.filter((s) => (group.sections as readonly string[]).includes(s.id));
}

export function tally(sections: ProfileSectionState[]): { filled: number; total: number } {
  return sections
    .filter((s) => !s.skipped)
    .reduce((sum, s) => ({ filled: sum.filled + s.filled, total: sum.total + s.total }), { filled: 0, total: 0 });
}
