'use client';

import { ChevronRight, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button, Input, Select, Skeleton, cn } from '@marketpilot/ui';
import { LEAD_PAGE_SIZES, type Lead, type LeadSort, type LeadStatus, type LeadsResponse } from '@marketpilot/contracts';
import { LeadContact } from './lead-contact';
import { STATUS_ORDER } from './status';
import { StatusSelect } from './status-select';

export interface LeadFilters {
  status: LeadStatus | undefined;
  leadType: string | undefined;
  q: string;
  sort: LeadSort;
  page: number;
  pageSize: number;
}

interface LeadsTableProps {
  data: LeadsResponse;
  filters: LeadFilters;
  onFilters: (next: Partial<LeadFilters>) => void;
  onOpen: (lead: Lead) => void;
  onMark: (lead: Lead, status: LeadStatus) => void;
  searching: boolean;
  fetching: boolean;
}

const tabClass = (on: boolean) =>
  cn(
    'inline-flex min-h-touch shrink-0 items-center gap-2 rounded-full border px-4 text-body font-semibold transition-colors duration-fast ease-standard',
    'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas',
    on ? 'border-accent bg-accent text-accent-on' : 'border-line bg-surface text-ink hover:bg-subtle',
  );

export function LeadsTable({ data, filters, onFilters, onOpen, onMark, searching, fetching }: LeadsTableProps) {
  const t = useTranslations('leads');
  const tabs: { status: LeadStatus | undefined; label: string; count: number }[] = [
    { status: undefined, label: t('tabs.all'), count: data.counts.all },
    ...STATUS_ORDER.map((status) => ({ status, label: t(`status.${status}`), count: data.counts[status] })),
  ];
  const first = (data.page - 1) * data.pageSize + 1;

  return (
    <div className="flex flex-col gap-4">
      <div role="group" aria-label={t('tabs.label')} className="-mx-4 flex gap-2 overflow-x-auto px-4 py-1 md:mx-0 md:flex-wrap md:px-0">
        {tabs.map((tab) => {
          const on = filters.status === tab.status;
          return (
            <button key={tab.label} type="button" aria-pressed={on} onClick={() => onFilters({ status: tab.status, page: 1 })} className={tabClass(on)}>
              {tab.label}
              <span className={cn('rounded-full px-2 text-caption tabular-nums', on ? 'bg-accent-on/20' : 'bg-subtle text-ink-secondary')}>{tab.count}</span>
            </button>
          );
        })}
      </div>

      <div className="flex flex-col gap-3 rounded-lg border border-line bg-surface p-3 md:p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-[1fr_auto_auto]">
          <div className="relative">
            <Search aria-hidden="true" className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-ink-tertiary" />
            <Input
              type="search"
              aria-label={t('filters.search')}
              placeholder={t('filters.search')}
              defaultValue={filters.q}
              onChange={(event) => onFilters({ q: event.target.value, page: 1 })}
              className="pl-9"
            />
          </div>
          <Select aria-label={t('filters.type')} value={filters.leadType ?? ''} onChange={(event) => onFilters({ leadType: event.target.value || undefined, page: 1 })}>
            <option value="">{t('filters.allTypes')}</option>
            {data.leadTypes.map((type) => (
              <option key={type} value={type}>
                {type}
              </option>
            ))}
          </Select>
          <Select aria-label={t('filters.sort')} value={filters.sort} onChange={(event) => onFilters({ sort: event.target.value as LeadSort })}>
            <option value="best">{t('filters.best')}</option>
            <option value="newest">{t('filters.newest')}</option>
          </Select>
        </div>

        {data.leads.length === 0 ? (
          <EmptyRows searching={searching} hasFilters={Boolean(filters.status || filters.leadType || filters.q)} onClear={() => onFilters({ status: undefined, leadType: undefined, q: '', page: 1 })} />
        ) : (
          <div className={cn('overflow-x-auto', fetching && 'opacity-70')}>
            <table className="w-full min-w-[720px] border-collapse text-left text-body">
              <thead>
                <tr className="border-b border-line text-caption uppercase tracking-wide text-ink-secondary">
                  <th scope="col" className="px-3 py-2 font-semibold">{t('table.business')}</th>
                  <th scope="col" className="px-3 py-2 font-semibold">{t('table.contact')}</th>
                  <th scope="col" className="px-3 py-2 font-semibold">{t('table.location')}</th>
                  <th scope="col" className="px-3 py-2 font-semibold">{t('table.match')}</th>
                  <th scope="col" className="px-3 py-2 font-semibold">{t('table.status')}</th>
                  <th scope="col" className="w-10 px-3 py-2"><span className="sr-only">{t('table.open')}</span></th>
                </tr>
              </thead>
              <tbody>
                {data.leads.map((lead) => (
                  <tr key={lead.id} className="border-b border-line last:border-b-0">
                    <td className="px-3 py-3 align-top">
                      <button type="button" onClick={() => onOpen(lead)} className="text-left font-semibold text-ink underline-offset-2 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                        {lead.companyName}
                      </button>
                      <span className="mt-1 block text-caption text-ink-secondary">{lead.leadType}</span>
                    </td>
                    <td className="px-3 py-3 align-top"><LeadContact lead={lead} empty={t('table.noContact')} /></td>
                    <td className="px-3 py-3 align-top text-ink-secondary">{lead.location ?? '–'}</td>
                    <td className="px-3 py-3 align-top">
                      <span className="flex items-center gap-2" role="img" aria-label={t('table.matchLabel', { score: lead.score })}>
                        <span className="font-semibold tabular-nums">{lead.score}</span>
                        <span aria-hidden="true" className="h-2 w-16 overflow-hidden rounded-full bg-muted">
                          <span className="block h-full rounded-full bg-accent" style={{ width: `${Math.min(100, Math.max(0, lead.score))}%` }} />
                        </span>
                      </span>
                    </td>
                    <td className="px-3 py-3 align-top">
                      <StatusSelect value={lead.status} label={t('table.statusOf', { name: lead.companyName })} onChange={(status) => onMark(lead, status)} className="h-control-sm" />
                    </td>
                    <td className="px-3 py-3 align-top">
                      <button type="button" onClick={() => onOpen(lead)} aria-label={t('table.openLead', { name: lead.companyName })} className="inline-flex size-8 items-center justify-center rounded-md text-ink-secondary hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
                        <ChevronRight className="size-4" aria-hidden="true" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {data.total > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-3">
            <p className="text-body text-ink-secondary">{t('pager.showing', { from: first, to: first + data.leads.length - 1, total: data.total })}</p>
            <div className="flex flex-wrap items-center gap-2">
              <Select aria-label={t('filters.perPage')} value={filters.pageSize} onChange={(event) => onFilters({ pageSize: Number(event.target.value), page: 1 })} className="h-control-sm w-auto">
                {LEAD_PAGE_SIZES.map((size) => (
                  <option key={size} value={size}>{t('pager.perPage', { size })}</option>
                ))}
              </Select>
              <Button variant="secondary" size="sm" disabled={data.page <= 1} onClick={() => onFilters({ page: data.page - 1 })}>{t('pager.prev')}</Button>
              <span className="text-body tabular-nums text-ink-secondary">{t('pager.page', { page: data.page, pages: data.pages })}</span>
              <Button variant="secondary" size="sm" disabled={data.page >= data.pages} onClick={() => onFilters({ page: data.page + 1 })}>{t('pager.next')}</Button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}

function EmptyRows({ searching, hasFilters, onClear }: { searching: boolean; hasFilters: boolean; onClear: () => void }) {
  const t = useTranslations('leads.empty');
  if (searching && !hasFilters) {
    return (
      <div aria-busy="true" className="flex flex-col gap-3 py-2">
        <p className="text-body text-ink-secondary">{t('searching')}</p>
        {[72, 88, 64, 80].map((width) => (
          <Skeleton key={width} className="h-6" style={{ width: `${width}%` }} />
        ))}
      </div>
    );
  }
  return (
    <div className="flex flex-col items-start gap-3 py-6">
      <p className="text-body text-ink-secondary">{hasFilters ? t('filtered') : t('none')}</p>
      {hasFilters ? <Button variant="secondary" size="sm" onClick={onClear}>{t('clear')}</Button> : null}
    </div>
  );
}
