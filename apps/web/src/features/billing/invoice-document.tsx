import type { Invoice, InvoiceParty } from '@marketpilot/contracts';

// A tax record, so it stays in English whatever the app language is.
const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'Asia/Kolkata' });

const money = (paise: number) =>
  `INR ${(paise / 100).toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

// The period end is the moment the next one starts, so the last day covered is the day before.
const lastDayOf = (iso: string) => day(new Date(new Date(iso).getTime() - 24 * 60 * 60_000).toISOString());

function Party({ label, party, right }: { label: string; party: InvoiceParty; right?: boolean }) {
  return (
    <div className={`flex min-w-0 flex-col gap-1 break-words ${right ? 'sm:items-end sm:text-right print:items-end print:text-right' : ''}`}>
      <p className="text-caption text-ink-secondary">{label}</p>
      <p className="text-label font-semibold text-ink">{party.name}</p>
      {party.gstin ? <p>GSTIN: {party.gstin}</p> : null}
      {party.email && !right ? <p>{party.email}</p> : null}
      {party.addressLines.map((line) => (
        <p key={line}>{line}</p>
      ))}
    </div>
  );
}

function TotalRow({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex justify-between gap-6 ${strong ? 'border-t border-ink pt-2 text-label font-semibold' : ''}`}>
      <dt>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

export function InvoiceDocument({ invoice }: { invoice: Invoice }) {
  const half = invoice.gstPercent / 2;
  return (
    <article className="flex flex-col gap-6 rounded-lg border border-line bg-surface p-4 text-body text-ink sm:p-8 print:border-0 print:p-0">
      <header className="flex flex-wrap items-start justify-between gap-4 border-b border-line pb-6">
        <p className="text-heading">MarketPilot</p>
        <div className="flex flex-col items-end gap-1 text-right">
          <h1 className="text-title">{invoice.isTest ? 'TEST INVOICE' : 'TAX INVOICE'}</h1>
          <p className="text-caption text-ink-secondary">#{invoice.number}</p>
          <p className="text-caption text-ink-secondary">Issued {day(invoice.issuedAt)}</p>
          <span className="rounded-full border border-success px-3 text-label text-success">PAID</span>
          {invoice.isTest ? <p className="text-caption text-danger">Test payment. Not a valid tax invoice.</p> : null}
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 print:grid-cols-2">
        <Party label="BILLED TO" party={invoice.buyer} />
        <Party label="FROM" party={invoice.seller} right />
      </div>

      <table className="w-full text-left">
        <thead className="border-b border-line text-caption text-ink-secondary">
          <tr>
            <th scope="col" className="py-2">DESCRIPTION</th>
            {invoice.sac ? <th scope="col" className="py-2">SAC</th> : null}
            <th scope="col" className="py-2 text-right">AMOUNT</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b border-line align-top">
            <td className="py-3">
              {invoice.description}
              {invoice.periodStart && invoice.periodEnd ? (
                <span className="block text-caption text-ink-secondary">
                  {day(invoice.periodStart)} – {lastDayOf(invoice.periodEnd)}
                </span>
              ) : null}
            </td>
            {invoice.sac ? <td className="py-3">{invoice.sac}</td> : null}
            <td className="py-3 text-right tabular-nums">{money(invoice.basePaise)}</td>
          </tr>
        </tbody>
      </table>

      <dl className="flex w-full max-w-form flex-col gap-2 self-end">
        <TotalRow label="Subtotal" value={money(invoice.basePaise)} />
        {invoice.igstPaise > 0 ? (
          <TotalRow label={`IGST (${invoice.gstPercent}%)`} value={money(invoice.igstPaise)} />
        ) : (
          <>
            <TotalRow label={`CGST (${half}%)`} value={money(invoice.cgstPaise)} />
            <TotalRow label={`SGST (${half}%)`} value={money(invoice.sgstPaise)} />
          </>
        )}
        <TotalRow label="Amount paid" value={money(invoice.totalPaise)} strong />
      </dl>

      <p className="text-caption text-ink-secondary">Place of supply: {invoice.placeOfSupply}</p>
      <p className="break-words rounded-md border border-line bg-subtle p-4">
        Paid on <strong>{day(invoice.paidAt)}</strong> via online payment (ref. {invoice.paymentReference}).
      </p>
      <footer className="border-t border-line pt-4 text-caption text-ink-secondary">
        This is a system-generated invoice and does not require a physical signature.
        {invoice.seller.email ? ` For billing queries contact ${invoice.seller.email} and quote the invoice number.` : ''}
      </footer>
    </article>
  );
}
