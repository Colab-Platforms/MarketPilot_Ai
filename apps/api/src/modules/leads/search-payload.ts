import type { StartLeadSearchInput } from '@marketpilot/contracts';

export interface BrandForLeads {
  ownerName: string;
  businessName: string;
  businessType: string;
  website: string | null;
  description: string | null;
  industry: string | null;
  countryCode: string;
  state: string | null;
  city: string | null;
  address: string | null;
  serviceAreas: string[];
}

export const LEAD_GOAL = 'Find potential customers';
export const LEAD_SOURCES = ['Public Business Websites'];

export function countryName(code: string): string {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' }).of(code.toUpperCase()) ?? code;
  } catch {
    return code;
  }
}

const present = <T>(value: T | null | undefined | '' | never[]): boolean =>
  value !== null && value !== undefined && value !== '' && !(Array.isArray(value) && value.length === 0);

function compact<T extends Record<string, unknown>>(entries: T): Partial<T> {
  return Object.fromEntries(Object.entries(entries).filter(([, value]) => present(value as never))) as Partial<T>;
}

// The request SellBird's POST /api/v1/businesses takes. Only fields it still reads are sent.
export function buildBusinessPayload(brand: BrandForLeads, search: StartLeadSearchInput): Record<string, unknown> {
  const wholeCountry = search.scope === 'country';
  return compact({
    owner_name: brand.ownerName,
    business_name: brand.businessName,
    business_type: brand.businessType,
    website: brand.website,
    business_description: brand.description,
    industry: brand.industry,
    location: compact({
      country: countryName(brand.countryCode),
      state: wholeCountry ? undefined : (search.state ?? brand.state),
      city: search.scope === 'city' ? (search.city ?? brand.city) : undefined,
      address: brand.address,
      service_areas: brand.serviceAreas,
      search_scope: search.scope === 'city' ? undefined : search.scope,
    }),
    lead_preferences: {
      lead_generation_goal: LEAD_GOAL,
      target_lead_count: search.targetCount,
      lead_types: search.leadTypes,
      preferred_sources: LEAD_SOURCES,
    },
  });
}
