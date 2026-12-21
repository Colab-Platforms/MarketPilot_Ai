import type { Lead, LeadsQuery } from '@marketpilot/contracts';
import { leadsToCsv } from './lead-csv';
import { buildLeadView } from './lead-view';
import { buildBusinessPayload, type BrandForLeads } from './search-payload';

const lead = (over: Partial<Lead>): Lead => ({
  id: 'a',
  companyName: 'Alpha Chemists',
  contactName: null,
  email: null,
  phone: null,
  website: null,
  location: 'Andheri',
  leadType: 'Pharmacy',
  industry: null,
  sourceUrl: null,
  score: 50,
  status: 'new',
  foundAt: '2026-12-01T00:00:00Z',
  ...over,
});

const query = (over: Partial<LeadsQuery> = {}): LeadsQuery => ({ page: 1, pageSize: 20, sort: 'best', ...over });

describe('buildLeadView', () => {
  const leads = [
    lead({ id: '1', score: 40, companyName: 'Low' }),
    lead({ id: '2', score: 90, companyName: 'High', leadType: 'Distributor', status: 'contacted' }),
    lead({ id: '3', score: 70, companyName: 'Mid', foundAt: '2026-12-10T00:00:00Z' }),
  ];

  it('orders by best match and counts every status regardless of filters', () => {
    const view = buildLeadView(leads, query({ status: 'new' }));
    expect(view.leads.map((l) => l.id)).toEqual(['3', '1']);
    expect(view.counts).toMatchObject({ all: 3, new: 2, contacted: 1 });
    expect(view.leadTypes).toEqual(['Distributor', 'Pharmacy']);
  });

  it('orders newest first and filters by type and search text', () => {
    expect(buildLeadView(leads, query({ sort: 'newest' })).leads[0]?.id).toBe('3');
    expect(buildLeadView(leads, query({ leadType: 'Distributor' })).leads.map((l) => l.id)).toEqual(['2']);
    expect(buildLeadView(leads, query({ q: 'mid' })).leads.map((l) => l.id)).toEqual(['3']);
  });

  it('clamps the page and reports at least one page when empty', () => {
    expect(buildLeadView(leads, query({ page: 9, pageSize: 20 })).page).toBe(1);
    const none = buildLeadView([], query());
    expect(none).toMatchObject({ total: 0, pages: 1, page: 1 });
  });
});

describe('buildBusinessPayload', () => {
  const brand: BrandForLeads = {
    ownerName: 'Testing Account',
    businessName: 'Avvtar Nutrition',
    businessType: 'Fitness and wellness',
    website: 'https://www.avvatarindia.com/',
    description: 'Avvatar',
    industry: 'Fitness and wellness',
    countryCode: 'IN',
    state: null,
    city: 'Mumbai',
    address: 'Mumbai',
    serviceAreas: ['All Over India'],
  };

  it('sends the supported fields and leaves out empty ones', () => {
    const payload = buildBusinessPayload(brand, {
      leadTypes: ['Retail Shops', 'Distributors'],
      scope: 'city',
      city: 'Mumbai',
      targetCount: 100,
    });
    expect(payload).toEqual({
      owner_name: 'Testing Account',
      business_name: 'Avvtar Nutrition',
      business_type: 'Fitness and wellness',
      website: 'https://www.avvatarindia.com/',
      business_description: 'Avvatar',
      industry: 'Fitness and wellness',
      location: { country: 'India', city: 'Mumbai', address: 'Mumbai', service_areas: ['All Over India'] },
      lead_preferences: {
        lead_generation_goal: 'Find potential customers',
        target_lead_count: 100,
        lead_types: ['Retail Shops', 'Distributors'],
        preferred_sources: ['Public Business Websites'],
      },
    });
  });

  it('sets the scope and drops the city for a state or all-India search', () => {
    const state = buildBusinessPayload(brand, { leadTypes: ['Salons'], scope: 'state', state: 'Gujarat', targetCount: 50 });
    expect(state.location).toMatchObject({ state: 'Gujarat', search_scope: 'state' });
    expect(state.location).not.toHaveProperty('city');
    const country = buildBusinessPayload(brand, { leadTypes: ['Salons'], scope: 'country', targetCount: 50 });
    expect(country.location).toMatchObject({ search_scope: 'country' });
    expect(country.location).not.toHaveProperty('state');
  });
});

describe('leadsToCsv', () => {
  it('quotes cells, keeps phone numbers readable and defuses formulas', () => {
    const csv = leadsToCsv([lead({ companyName: 'A, "B"', phone: '+91 90000 11111', email: '=cmd()' })]);
    const [, row] = csv.split('\r\n');
    expect(row).toContain('"A, ""B"""');
    expect(row).toContain('+91 90000 11111');
    expect(row).toContain("'=cmd()");
  });
});
