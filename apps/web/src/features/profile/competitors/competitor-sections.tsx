import type { ReactNode } from 'react';
import type { Competitor } from '@marketpilot/contracts';
import { Badge } from '@marketpilot/ui';
import { CompetitorLogo, hostOf } from './competitor-parts';
import { CompetitorProducts } from './competitor-products';

export interface Section {
  id: string;
  label: string;
  content: ReactNode;
}

const missing = (text = 'Not found on their website.') => (
  <p className="rounded-md border border-dashed border-line p-4 text-body text-ink-tertiary">{text}</p>
);
const paragraph = (text: string | null | undefined) => (text ? <p className="text-body text-ink">{text}</p> : null);

const External = ({ href, children }: { href: string; children: ReactNode }) => (
  <a href={href} target="_blank" rel="noopener noreferrer" className="break-all text-label text-accent hover:underline">
    {children}
  </a>
);

// "facebook.com/company/acme" reads better as "acme".
const handleOf = (url: string) => url.replace(/\/+$/, '').split('/').pop() ?? url;

function Branding({ competitor }: { competitor: Competitor }) {
  const { name, logoUrl, research } = competitor;
  const { tagline = null, colors = [], tone = [], socials = [] } = research.profile ?? {};
  return (
    <>
      <div className="flex items-center gap-4">
        <CompetitorLogo name={name} logoUrl={logoUrl} />
        <div className="min-w-0">
          <p className="text-title">{name}</p>
          {tagline ? <p className="text-body italic text-ink-secondary">“{tagline}”</p> : null}
        </div>
      </div>
      {colors.length > 0 || tone.length > 0 ? (
        <div className="grid gap-3 md:grid-cols-2">
          <div className="flex flex-col gap-2 rounded-lg bg-subtle p-4">
            <p className="text-label text-ink-secondary">Brand colours</p>
            {colors.length > 0 ? (
              <ul className="flex flex-wrap gap-3">
                {colors.map((hex) => (
                  <li key={hex} className="flex flex-col items-center gap-1 text-caption text-ink-secondary">
                    {/* Their colour is data, not one of our tokens. */}
                    <span aria-hidden="true" className="size-12 rounded-md border border-line" style={{ backgroundColor: hex }} />
                    {hex}
                  </li>
                ))}
              </ul>
            ) : (
              missing()
            )}
          </div>
          <div className="flex flex-col gap-2 rounded-lg bg-subtle p-4">
            <p className="text-label text-ink-secondary">Tone of voice</p>
            {tone.length > 0 ? (
              <ul className="flex flex-wrap gap-2">
                {tone.map((word) => (
                  <li key={word} className="rounded-full bg-surface px-3 py-1 text-label text-ink">
                    {word}
                  </li>
                ))}
              </ul>
            ) : (
              missing()
            )}
          </div>
        </div>
      ) : null}
      {socials.length > 0 ? (
        <dl className="divide-y divide-line border-y border-line">
          {socials.map((social) => (
            <div key={social.url} className="flex items-center gap-3 py-2">
              <dt className="w-tile shrink-0 text-body capitalize text-ink-secondary">{social.provider}</dt>
              <dd className="min-w-0 truncate">
                <External href={social.url}>{handleOf(social.url)}</External>
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
    </>
  );
}

export function sectionsOf(competitor: Competitor): Section[] {
  const { summary, whySimilar, priceRange, positioning, websiteUrl, research } = competitor;
  const sellsOn = research.profile?.sellsOn ?? [];
  return [
    { id: 'brand', label: 'Name and branding', content: <Branding competitor={competitor} /> },
    { id: 'about', label: 'About the business', content: paragraph(research.profile?.about ?? summary) ?? missing() },
    {
      id: 'position',
      label: 'Market positioning',
      content:
        positioning || priceRange || whySimilar ? (
          <>
            {paragraph(positioning)}
            {priceRange ? <p className="text-body text-ink">Price level: {priceRange}</p> : null}
            {whySimilar ? (
              <div className="rounded-md bg-subtle p-4">
                <p className="text-label text-ink">Why they compete</p>
                <p className="text-body text-ink">{whySimilar}</p>
              </div>
            ) : null}
          </>
        ) : (
          missing()
        ),
    },
    { id: 'products', label: 'Products', content: <CompetitorProducts competitor={competitor} /> },
    { id: 'audience', label: 'Target audience', content: paragraph(research.profile?.audience) ?? missing() },
    { id: 'trending', label: 'Trending post', content: missing('We do not collect their social posts yet.') },
    { id: 'strategy', label: 'Marketing strategy', content: missing('We do not collect this yet.') },
    {
      id: 'channels',
      label: 'Where they sell',
      content:
        websiteUrl || sellsOn.length > 0 ? (
          <ul className="flex flex-col gap-2">
            {[
              ...(websiteUrl ? [{ name: 'Own website', url: websiteUrl, note: hostOf(websiteUrl) }] : []),
              ...sellsOn.map((channel) => ({ ...channel, note: 'Linked from their website' })),
            ].map((channel) => (
              <li key={channel.name} className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-line p-3">
                <span className="min-w-0">
                  <span className="block text-label text-ink">{channel.name}</span>
                  <External href={channel.url}>{channel.note}</External>
                </span>
                <Badge tone="success">Sells here</Badge>
              </li>
            ))}
          </ul>
        ) : (
          missing()
        ),
    },
  ];
}
