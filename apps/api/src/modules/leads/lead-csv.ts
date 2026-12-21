import type { Lead } from '@marketpilot/contracts';

const HEADER = ['Business', 'Type', 'Status', 'Match', 'Phone', 'Email', 'Website', 'Location', 'Source'];

// A cell that starts like a formula would run in Excel; a phone like "+91 90000" must stay as typed.
const FORMULA_START = /^([=@]|[+-][^\d\s])/;

function cell(value: string | number | null): string {
  const text = value === null ? '' : String(value);
  const safe = FORMULA_START.test(text) ? `'${text}` : text;
  return /[",\r\n]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

export function leadsToCsv(leads: Lead[]): string {
  const rows = leads.map((lead) =>
    [lead.companyName, lead.leadType, lead.status, lead.score, lead.phone, lead.email, lead.website, lead.location, lead.sourceUrl].map(cell),
  );
  return [HEADER.map(cell), ...rows].map((row) => row.join(',')).join('\r\n') + '\r\n';
}
