import { z } from 'zod';

// The business kinds the lead bot can search for, written the way SellBird accepts them.
export const LEAD_TYPE_OPTIONS = [
  'Grocery Stores',
  'Retail Shops',
  'Distributors',
  'Restaurants',
  'Cafes',
  'Caterers',
  'Hotels',
  'Sweet & Bakery Shops',
  'Offices',
  'Schools & Colleges',
  'Clinics',
  'Pharmacies',
  'Gyms',
  'Salons',
  'Event Venues',
  'Clothing Stores',
  'Hardware Stores',
  'Electronics Stores',
] as const;

export const MAX_LEAD_TYPES = 6;
export const MAX_LEAD_TARGET = 500;
export const DEFAULT_LEAD_TARGET = 50;

export const leadScopeSchema = z.enum(['city', 'state', 'country']);
export type LeadScope = z.infer<typeof leadScopeSchema>;

// The wire values SellBird uses, in the order a lead moves through them.
export const leadStatusSchema = z.enum(['new', 'contacted', 'qualified', 'converted', 'rejected']);
export type LeadStatus = z.infer<typeof leadStatusSchema>;

export const searchStatusSchema = z.enum(['pending', 'processing', 'completed', 'partially_completed', 'failed']);
export type SearchStatus = z.infer<typeof searchStatusSchema>;

const nameField = z.string().trim().min(1).max(120);

export const startLeadSearchSchema = z
  .object({
    leadTypes: z.array(z.enum(LEAD_TYPE_OPTIONS)).min(1).max(MAX_LEAD_TYPES),
    scope: leadScopeSchema.default('city'),
    city: nameField.optional(),
    state: nameField.optional(),
    targetCount: z.number().int().min(1).max(MAX_LEAD_TARGET).default(DEFAULT_LEAD_TARGET),
  })
  .superRefine((value, ctx) => {
    if (value.scope === 'city' && !value.city) {
      ctx.addIssue({ code: 'custom', path: ['city'], message: 'Enter the city to search in' });
    }
    if (value.scope === 'state' && !value.state) {
      ctx.addIssue({ code: 'custom', path: ['state'], message: 'Enter the state to search in' });
    }
  });
export type StartLeadSearchInput = z.infer<typeof startLeadSearchSchema>;

export const leadSortSchema = z.enum(['best', 'newest']);
export type LeadSort = z.infer<typeof leadSortSchema>;

export const LEAD_PAGE_SIZES = [20, 50] as const;

export const leadsQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().refine((n) => (LEAD_PAGE_SIZES as readonly number[]).includes(n)).default(20),
  status: leadStatusSchema.optional(),
  leadType: z.string().trim().min(1).max(80).optional(),
  q: z.string().trim().max(100).optional(),
  sort: leadSortSchema.default('best'),
});
export type LeadsQuery = z.infer<typeof leadsQuerySchema>;

export const updateLeadStatusSchema = z.object({ status: leadStatusSchema });
export type UpdateLeadStatusInput = z.infer<typeof updateLeadStatusSchema>;

export const leadSchema = z.object({
  id: z.string(),
  companyName: z.string(),
  contactName: z.string().nullable(),
  email: z.string().nullable(),
  phone: z.string().nullable(),
  website: z.string().nullable(),
  location: z.string().nullable(),
  leadType: z.string(),
  industry: z.string().nullable(),
  sourceUrl: z.string().nullable(),
  score: z.number(),
  status: leadStatusSchema,
  foundAt: z.string(),
});
export type Lead = z.infer<typeof leadSchema>;

export const leadSearchSchema = z.object({
  id: z.string(),
  status: searchStatusSchema,
  message: z.string().nullable(),
  leadTypes: z.array(z.string()),
  scope: leadScopeSchema,
  city: z.string().nullable(),
  state: z.string().nullable(),
  targetCount: z.number().int(),
  citiesSearched: z.number().int().nullable(),
  citiesTotal: z.number().int().nullable(),
  nextRunAt: z.string().nullable(),
  startedAt: z.string().nullable(),
  finishedAt: z.string().nullable(),
  createdAt: z.string(),
});
export type LeadSearch = z.infer<typeof leadSearchSchema>;

export const leadCountsSchema = z.object({
  all: z.number().int(),
  new: z.number().int(),
  contacted: z.number().int(),
  qualified: z.number().int(),
  converted: z.number().int(),
  rejected: z.number().int(),
});
export type LeadCounts = z.infer<typeof leadCountsSchema>;

// `locked` is true when the plan has no lead bot; the page then shows the upgrade card.
export const leadsResponseSchema = z.object({
  locked: z.boolean(),
  // True when SellBird could not be reached and the list is our saved copy.
  stale: z.boolean(),
  search: leadSearchSchema.nullable(),
  // What the search form starts with, taken from the business profile.
  defaults: z.object({ city: z.string().nullable(), state: z.string().nullable() }),
  counts: leadCountsSchema,
  leadTypes: z.array(z.string()),
  total: z.number().int(),
  page: z.number().int(),
  pages: z.number().int(),
  pageSize: z.number().int(),
  leads: z.array(leadSchema),
});
export type LeadsResponse = z.infer<typeof leadsResponseSchema>;

export const startLeadSearchResponseSchema = z.object({ search: leadSearchSchema });
export type StartLeadSearchResponse = z.infer<typeof startLeadSearchResponseSchema>;

export const leadStatusResponseSchema = z.object({ id: z.string(), status: leadStatusSchema });
export type LeadStatusResponse = z.infer<typeof leadStatusResponseSchema>;
