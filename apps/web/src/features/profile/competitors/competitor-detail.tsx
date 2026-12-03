'use client';

import { useEffect, useId } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Alert, Badge, Button, PanelDialog, Spinner } from '@marketpilot/ui';
import { useResearchCompetitor } from './competitor-api';
import { CompetitorActions, CompetitorLogo, hostOf, type CompetitorActionProps } from './competitor-parts';
import { sectionsOf } from './competitor-sections';

interface CompetitorDetailProps extends CompetitorActionProps {
  canEdit: boolean;
  error: string | null;
  position: number;
  total: number;
  onStep: (by: 1 | -1) => void;
  onClose: () => void;
}

function Pager({ position, total, onStep }: Pick<CompetitorDetailProps, 'position' | 'total' | 'onStep'>) {
  return (
    <div className="flex items-center gap-1 rounded-full border border-line" role="group" aria-label="Browse competitors">
      <Button variant="ghost" size="sm" onClick={() => onStep(-1)} aria-label="Previous competitor">
        <ChevronLeft className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </Button>
      <span className="whitespace-nowrap text-label tabular-nums text-ink-secondary" aria-live="polite">
        {position} of {total}
      </span>
      <Button variant="ghost" size="sm" onClick={() => onStep(1)} aria-label="Next competitor">
        <ChevronRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </Button>
    </div>
  );
}

export function CompetitorDetail({ canEdit, error, position, total, onStep, onClose, ...actions }: CompetitorDetailProps) {
  const prefix = useId();
  const { competitor } = actions;
  const sections = sectionsOf(competitor);
  const { mutate: research, isError: couldNotStart } = useResearchCompetitor();
  const { id, websiteUrl, name, logoUrl, status: keptStatus } = competitor;
  const { status, researchedAt } = competitor.research;
  const shouldStart = canEdit && websiteUrl !== null && status === 'not_started';
  useEffect(() => {
    if (shouldStart) research({ id });
  }, [shouldStart, id, research]);
  const jump = (section: string) =>
    document.getElementById(`${prefix}${section}`)?.scrollIntoView({ block: 'start', behavior: 'smooth' });

  return (
    <PanelDialog
      onClose={onClose}
      title={name}
      description={[websiteUrl ? hostOf(websiteUrl) : null, 'Competitor profile'].filter(Boolean).join(' · ')}
      leading={<CompetitorLogo key={id} name={name} logoUrl={logoUrl} />}
      actions={total > 1 ? <Pager position={position} total={total} onStep={onStep} /> : null}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {researchedAt ? (
              <p className="text-caption text-ink-tertiary">
                From their website, read on {new Date(researchedAt).toLocaleDateString('en-IN', { dateStyle: 'medium' })}
              </p>
            ) : null}
            {canEdit && status === 'completed' ? (
              <Button variant="ghost" size="sm" onClick={() => research({ id, again: true })}>
                Read again
              </Button>
            ) : null}
          </div>
          {canEdit ? (
            <div className="flex flex-wrap items-center gap-2">
              {keptStatus === 'kept' ? <Badge tone="success">Kept</Badge> : null}
              <CompetitorActions key={id} {...actions} />
            </div>
          ) : null}
        </div>
      }
    >
      <div className="flex flex-col md:flex-row md:items-start">
        <nav
          aria-label="Sections"
          className="sticky top-0 z-10 flex gap-1 overflow-x-auto border-b border-line bg-surface p-2 md:w-tile md:shrink-0 md:flex-col md:border-b-0 md:p-3"
        >
          {sections.map((section) => (
            <Button key={section.id} variant="ghost" size="sm" className="shrink-0 justify-start" onClick={() => jump(section.id)}>
              {section.label}
            </Button>
          ))}
        </nav>
        <div className="flex min-w-0 flex-1 flex-col gap-6 p-4 md:p-6">
          {error ? <Alert tone="danger">{error}</Alert> : null}
          {status === 'running' ? (
            <p className="flex items-center gap-2 text-body text-ink-secondary" role="status">
              <Spinner />
              Reading their website. This can take a minute.
            </p>
          ) : null}
          {status === 'failed' || couldNotStart ? (
            <Alert tone="info">
              We could not read their website.{' '}
              {canEdit ? (
                <button type="button" className="underline underline-offset-2" onClick={() => research({ id })}>
                  Try again
                </button>
              ) : null}
            </Alert>
          ) : null}
          {sections.map((section, index) => (
            <section
              key={section.id}
              id={`${prefix}${section.id}`}
              aria-labelledby={`${prefix}${section.id}-title`}
              className="flex scroll-mt-16 flex-col gap-4 border-b border-line pb-6 last:border-b-0 last:pb-0 md:scroll-mt-4"
            >
              <h3 id={`${prefix}${section.id}-title`} className="text-caption font-bold uppercase tracking-wide text-ink-secondary">
                {index + 1} · {section.label}
              </h3>
              {section.content}
            </section>
          ))}
        </div>
      </div>
    </PanelDialog>
  );
}
