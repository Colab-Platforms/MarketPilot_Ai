const IST_OFFSET_MS = 5.5 * 60 * 60_000;
const APRIL = 3;

// The Indian financial year runs April to March, counted in Indian time. Named by the year it starts.
export function financialYearOf(date: Date): number {
  const ist = new Date(date.getTime() + IST_OFFSET_MS);
  return ist.getUTCMonth() >= APRIL ? ist.getUTCFullYear() : ist.getUTCFullYear() - 1;
}

// GST limits an invoice number to 16 characters.
export function formatInvoiceNumber(series: string, sequence: number): string {
  return `${series}-${String(sequence).padStart(4, '0')}`;
}
