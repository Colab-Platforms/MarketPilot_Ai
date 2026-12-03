'use client';

import { useEffect, useState } from 'react';
import { Alert, Button, ProgressRing, Skeleton } from '@marketpilot/ui';
import { useAuthStore } from '@/lib/auth-store';
import { Catalogue } from './catalogue';
import { CompetitorList } from './competitors/competitor-list';
import { LearnedList } from './learned/learned-list';
import { NextStep, suggestionsFrom, type Suggestion } from './next-step';
import { useProfile } from './profile-api';
import { ProfileSection } from './profile-section';
import { ScanPanel } from './scan-panel';
import { SECTION_GROUPS } from './section-groups';
import { SectionNav } from './section-nav';

const EDIT_ROLES = new Set(['owner', 'admin', 'manager']);
// Sections with their own editor stay on the page even when all their fields are hidden.
const SECTIONS_WITH_EDITOR = new Set(['products', 'competitors', 'content']);
const GROUP_ORDER: string[] = SECTION_GROUPS.flatMap((g) => [...g.sections]);

function ProfileSkeleton() {
  return (
    <div className="flex flex-col gap-6" role="status" aria-live="polite">
      <span className="sr-only">Loading your brand profile</span>
      <Skeleton className="h-chart-sm w-full" />
      <Skeleton className="h-control w-full" />
      <Skeleton className="h-tile w-full" />
    </div>
  );
}

export function ProfilePage() {
  const query = useProfile();
  const role = useAuthStore((state) => state.context?.role);
  const canEdit = role ? EDIT_ROLES.has(role) : false;
  const [active, setActive] = useState('basics');
  const [focusKey, setFocusKey] = useState<string | null>(null);
  const profile = query.data;

  // Deep links such as /brand#goals open that section.
  useEffect(() => {
    const fromHash = window.location.hash.slice(1);
    if (fromHash) setActive(fromHash);
  }, []);

  function choose(id: string, field: string | null = null) {
    setActive(id);
    setFocusKey(field);
    window.history.replaceState(null, '', `#${id}`);
    if (!field) document.getElementById('profile-section')?.scrollIntoView({ block: 'start', behavior: 'smooth' });
  }

  if (query.isPending) return <ProfileSkeleton />;
  if (query.isError || !profile) {
    return (
      <div className="flex flex-col items-start gap-4">
        <Alert tone="danger" title="We could not load your brand profile">
          Check your connection and try again.
        </Alert>
        <Button variant="secondary" onClick={() => void query.refetch()}>
          Try again
        </Button>
      </div>
    );
  }

  const sections = profile.sections
    .filter((s) => SECTIONS_WITH_EDITOR.has(s.id) || s.fields.some((f) => !f.hidden))
    .sort((a, b) => rank(a.id) - rank(b.id));
  const section = sections.find((s) => s.id === active) ?? sections[0]!;
  const position = sections.indexOf(section) + 1;
  const { filled, total } = profile.completeness;
  const percent = total > 0 ? Math.round((filled / total) * 100) : 0;
  const logo = profile.sections.flatMap((s) => s.fields).find((f) => f.key === 'logoUrl')?.value;
  const logoUrl = typeof logo === 'string' ? logo : null;
  const suggestions = canEdit ? suggestionsFrom(sections) : [];

  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-4 md:gap-6">
      <ScanPanel
        brand={profile.brand}
        logoUrl={logoUrl}
        canEdit={canEdit}
        onAddWebsite={() => choose('basics', 'brand.websiteUrl')}
        lead={
          <>
            <ProgressRing
              className="size-16 shrink-0"
              percent={percent}
              label={`Brand profile ${percent}% complete: ${filled} of ${total} details filled in`}
            />
            <span className="flex min-w-0 flex-col gap-1">
              <h1 className="font-display text-display font-bold">Brand profile</h1>
              <span className="text-body text-ink-secondary">
                {filled} of {total} details filled. The more we know, the more your posts sound like you.
              </span>
            </span>
          </>
        }
      />

      <NextStep
        suggestions={suggestions}
        onOpen={(s: Suggestion) => choose(s.section.id, s.field.key)}
      />

      <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:gap-6">
        <SectionNav sections={sections} activeId={section.id} onChoose={(id) => choose(id)} />
        <div id="profile-section" className="min-w-0 flex-1 scroll-mt-24">
          <ProfileSection
            key={`${section.id}:${focusKey ?? ''}`}
            section={section}
            position={position}
            count={sections.length}
            canEdit={canEdit}
            focusKey={focusKey}
            lead={
              section.id === 'products' ? (
                <Catalogue canEdit={canEdit} />
              ) : section.id === 'competitors' ? (
                <CompetitorList canEdit={canEdit} />
              ) : section.id === 'content' ? (
                <LearnedList canEdit={canEdit} />
              ) : undefined
            }
          />
        </div>
      </div>
    </div>
  );
}

function rank(id: string): number {
  const index = GROUP_ORDER.indexOf(id);
  return index === -1 ? GROUP_ORDER.length : index;
}
