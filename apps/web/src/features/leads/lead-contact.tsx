import type { Lead } from '@marketpilot/contracts';
import { hrefOf, labelOf } from './status';

const linkClass = 'break-all underline underline-offset-2 hover:text-accent';

// Phone, email and website of one lead, each only when it exists. `empty` is shown when none do.
export function LeadContact({ lead, empty }: { lead: Lead; empty: string }) {
  const phone = lead.phone;
  const email = lead.email;
  const website = lead.website;
  if (!phone && !email && !website) return <span className="text-ink-tertiary">{empty}</span>;
  return (
    <span className="flex flex-col gap-1 text-body text-ink">
      {phone ? (
        <a href={`tel:${phone.replace(/\s/g, '')}`} className={linkClass}>
          {phone}
        </a>
      ) : null}
      {email ? (
        <a href={`mailto:${email}`} className={linkClass}>
          {email}
        </a>
      ) : null}
      {website ? (
        <a href={hrefOf(website)} target="_blank" rel="noopener noreferrer" className={linkClass}>
          {labelOf(website)}
        </a>
      ) : null}
    </span>
  );
}
