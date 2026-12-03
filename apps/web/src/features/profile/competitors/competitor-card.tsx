'use client';

import { ArrowRight } from 'lucide-react';
import { Badge } from '@marketpilot/ui';
import { CompetitorActions, CompetitorLogo, hostOf, type CompetitorActionProps } from './competitor-parts';

interface CompetitorCardProps extends CompetitorActionProps {
  canEdit: boolean;
  onView: () => void;
}

export function CompetitorCard(props: CompetitorCardProps) {
  const { name, websiteUrl, logoUrl, summary, whySimilar, offerings, status, source } = props.competitor;

  return (
    <li className="flex flex-col gap-3 rounded-md border border-line bg-surface p-4">
      <div className="flex items-center gap-3">
        <CompetitorLogo name={name} logoUrl={logoUrl} />
        <div className="min-w-0 flex-1">
          <p className="text-label text-ink">{name}</p>
          {websiteUrl ? (
            <a
              href={websiteUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="break-all text-caption text-accent hover:underline"
            >
              {hostOf(websiteUrl)}
            </a>
          ) : null}
        </div>
        {status === 'kept' ? <Badge tone="success">Kept</Badge> : null}
      </div>

      {summary ? <p className="text-body text-ink-secondary">{summary}</p> : null}
      {whySimilar ? (
        <p className="text-body text-ink-secondary">
          <strong className="text-label text-ink">Why they compete: </strong>
          {whySimilar}
        </p>
      ) : null}
      {source === 'owner' ? <p className="text-caption text-ink-tertiary">Added by you</p> : null}
      {offerings.length > 0 ? (
        <ul className="flex flex-wrap gap-1" aria-label={`What ${name} sells`}>
          {offerings.map((item) => (
            <li key={item} className="rounded-full bg-subtle px-2 text-caption text-ink">
              {item}
            </li>
          ))}
        </ul>
      ) : null}

      {props.canEdit ? (
        <div className="mt-auto pt-1">
          <CompetitorActions {...props} />
        </div>
      ) : null}

      <button
        type="button"
        onClick={props.onView}
        aria-haspopup="dialog"
        aria-label={`View ${name} in detail`}
        className={`-mx-4 -mb-4 flex h-control items-center justify-between gap-2 rounded-b-md border-t border-line px-4 text-label text-accent hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent ${
          props.canEdit ? '' : 'mt-auto'
        }`}
      >
        View in detail
        <ArrowRight className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </button>
    </li>
  );
}
