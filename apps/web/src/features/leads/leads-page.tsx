'use client';

import { useEffect, useState } from 'react';
import { Download } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Skeleton } from '@marketpilot/ui';
import type { Lead, LeadsQuery } from '@marketpilot/contracts';
import { PageHeader } from '@/components/page-header';
import { LeadDrawer } from './lead-drawer';
import { downloadLeadsCsv, useLeads, useMarkLead } from './leads-api';
import { LeadsTable, type LeadFilters } from './leads-table';
import { LockedCard } from './locked-card';
import { SearchForm } from './search-form';
import { SearchSummary } from './search-summary';

const SEARCH_DEBOUNCE_MS = 300;
const INITIAL: LeadFilters = { status: undefined, leadType: undefined, q: '', sort: 'best', page: 1, pageSize: 20 };

function useDebounced<T>(value: T, ms: number): T {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    const timer = setTimeout(() => setSettled(value), ms);
    return () => clearTimeout(timer);
  }, [value, ms]);
  return settled;
}

function PageSkeleton() {
  return (
    <div aria-busy="true" className="flex flex-col gap-4">
      <Skeleton className="h-20 w-full" />
      <Skeleton className="h-10 w-2/3" />
      <Skeleton className="h-64 w-full" />
    </div>
  );
}

export function LeadsPage() {
  const t = useTranslations('leads');
  const [filters, setFilters] = useState<LeadFilters>(INITIAL);
  const [editing, setEditing] = useState(false);
  const [openId, setOpenId] = useState<string | null>(null);
  const [exportFailed, setExportFailed] = useState(false);
  const q = useDebounced(filters.q, SEARCH_DEBOUNCE_MS);
  const query: LeadsQuery = { ...filters, q: q || undefined };
  const leads = useLeads(query);
  const mark = useMarkLead();
  const data = leads.data;

  const searching = data?.search?.status === 'pending' || data?.search?.status === 'processing';
  const hasSearch = Boolean(data?.search) && data?.search?.status !== 'failed';
  const showForm = Boolean(data) && !data?.locked && (!data?.search || data.search.status === 'failed' || editing);
  const open: Lead | undefined = data?.leads.find((lead) => lead.id === openId);

  function change(next: Partial<LeadFilters>) {
    setFilters((current) => ({ ...current, ...next }));
  }

  async function exportCsv() {
    setExportFailed(false);
    try {
      await downloadLeadsCsv();
    } catch {
      setExportFailed(true);
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-6">
      <PageHeader
        size="large"
        title={t('title')}
        description={t('description')}
        actions={
          hasSearch && data && data.counts.all > 0 ? (
            <Button variant="secondary" onClick={exportCsv} className="hidden md:inline-flex">
              <Download className="size-4" aria-hidden="true" />
              {t('download')}
            </Button>
          ) : null
        }
      />

      {exportFailed ? <Alert tone="danger">{t('exportFailed')}</Alert> : null}

      {leads.isPending ? <PageSkeleton /> : null}

      {leads.isError && !data ? (
        <Alert tone="danger" title={t('error.title')}>
          <p>{t('error.body')}</p>
          <Button variant="secondary" size="sm" className="mt-3" onClick={() => void leads.refetch()}>
            {t('error.retry')}
          </Button>
        </Alert>
      ) : null}

      {data?.locked ? <LockedCard /> : null}

      {showForm && data ? (
        <SearchForm
          editing={Boolean(data.search) && data.search?.status !== 'failed'}
          defaults={data.defaults}
          previous={data.search}
          onDone={() => {
            setEditing(false);
            setFilters(INITIAL);
          }}
          onCancel={() => setEditing(false)}
        />
      ) : null}

      {data?.search && !data.locked && !showForm ? (
        <>
          {data.stale ? <Alert tone="warning">{t('stale')}</Alert> : null}
          <SearchSummary search={data.search} total={data.counts.all} onChange={() => setEditing(true)} />
          <LeadsTable
            data={data}
            filters={filters}
            onFilters={change}
            onOpen={(lead) => setOpenId(lead.id)}
            onMark={(lead, status) => mark.mutate({ id: lead.id, status })}
            searching={searching}
            fetching={leads.isFetching}
          />
        </>
      ) : null}

      {mark.isError ? <Alert tone="danger">{t('markFailed')}</Alert> : null}

      {open ? (
        <LeadDrawer
          lead={open}
          saving={mark.isPending}
          onMark={(status) => mark.mutate({ id: open.id, status })}
          onClose={() => setOpenId(null)}
        />
      ) : null}
    </div>
  );
}
