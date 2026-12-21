import type { Lead, LeadCounts, LeadsQuery } from '@marketpilot/contracts';

export interface LeadView {
  counts: LeadCounts;
  leadTypes: string[];
  total: number;
  page: number;
  pages: number;
  leads: Lead[];
}

const byNewest = (a: Lead, b: Lead): number => b.foundAt.localeCompare(a.foundAt);

export function countByStatus(leads: Lead[]): LeadCounts {
  const counts: LeadCounts = { all: leads.length, new: 0, contacted: 0, qualified: 0, converted: 0, rejected: 0 };
  for (const lead of leads) counts[lead.status] += 1;
  return counts;
}

// Filters, orders and pages the whole lead list. Counts ignore the filters so the tabs stay stable.
export function buildLeadView(leads: Lead[], query: LeadsQuery): LeadView {
  const needle = query.q?.toLowerCase();
  const matching = leads.filter(
    (lead) =>
      (!query.status || lead.status === query.status) &&
      (!query.leadType || lead.leadType === query.leadType) &&
      (!needle || `${lead.companyName} ${lead.location ?? ''}`.toLowerCase().includes(needle)),
  );
  const ordered = [...matching].sort((a, b) =>
    query.sort === 'newest' ? byNewest(a, b) : b.score - a.score || byNewest(a, b),
  );
  const pages = Math.max(1, Math.ceil(ordered.length / query.pageSize));
  const page = Math.min(query.page, pages);
  return {
    counts: countByStatus(leads),
    leadTypes: [...new Set(leads.map((lead) => lead.leadType))].sort(),
    total: ordered.length,
    page,
    pages,
    leads: ordered.slice((page - 1) * query.pageSize, page * query.pageSize),
  };
}
