'use client';

import { ExternalLink, MapPin } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { PanelDialog } from '@marketpilot/ui';
import type { Lead, LeadStatus } from '@marketpilot/contracts';
import { LeadContact } from './lead-contact';
import { initials } from './status';
import { StatusSelect } from './status-select';

interface LeadDrawerProps {
  lead: Lead;
  saving: boolean;
  onMark: (status: LeadStatus) => void;
  onClose: () => void;
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-1">
      <dt className="text-caption font-semibold uppercase tracking-wide text-ink-secondary">{label}</dt>
      <dd className="text-body text-ink">{children}</dd>
    </div>
  );
}

export function LeadDrawer({ lead, saving, onMark, onClose }: LeadDrawerProps) {
  const t = useTranslations('leads.drawer');
  const found = new Date(lead.foundAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  const mapHref = lead.location ? `https://www.openstreetmap.org/search?query=${encodeURIComponent(lead.location)}` : null;

  return (
    <PanelDialog
      onClose={onClose}
      title={lead.companyName}
      description={lead.leadType}
      leading={
        <span aria-hidden="true" className="flex size-10 shrink-0 items-center justify-center rounded-md bg-accent-subtle text-label font-bold text-accent">
          {initials(lead.companyName)}
        </span>
      }
      compact
    >
      <dl className="flex flex-col gap-5 p-4 md:p-6">
        <Row label={t('status')}>
          <StatusSelect value={lead.status} label={t('status')} disabled={saving} onChange={onMark} className="max-w-xs" />
        </Row>
        <Row label={t('match')}>
          <span className="font-semibold tabular-nums">{lead.score}</span>
          <span className="text-ink-secondary"> / 100</span>
        </Row>
        <Row label={t('contact')}>
          <LeadContact lead={lead} empty={t('noContact')} />
          {lead.contactName ? <span className="mt-1 block text-ink-secondary">{lead.contactName}</span> : null}
        </Row>
        <Row label={t('location')}>
          {lead.location ?? '–'}
          {mapHref ? (
            <a href={mapHref} target="_blank" rel="noopener noreferrer" className="mt-1 flex items-center gap-1 text-accent underline underline-offset-2">
              <MapPin className="size-4" aria-hidden="true" />
              {t('map')}
            </a>
          ) : null}
        </Row>
        {lead.industry ? <Row label={t('industry')}>{lead.industry}</Row> : null}
        <Row label={t('found')}>{found}</Row>
        {lead.sourceUrl ? (
          <Row label={t('source')}>
            <a href={lead.sourceUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-accent underline underline-offset-2">
              {t('viewSource')}
              <ExternalLink className="size-4" aria-hidden="true" />
            </a>
          </Row>
        ) : null}
      </dl>
    </PanelDialog>
  );
}
