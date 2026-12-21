import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { ErrorCode, leadStatusSchema, searchStatusSchema, type Lead, type SearchStatus } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import type { Env } from '@/config';

// SellBird runs on a host that sleeps when idle; the first call after a pause can take this long.
const TIMEOUT_MS = 45_000;
const PAGE_LIMIT = 100;
// 500 leads is the most one search can ask for.
const MAX_PAGES = 5;
// Filtering and paging on our side re-reads the same search; a short memory keeps that to one SellBird round.
const SNAPSHOT_TTL_MS = 20_000;

const text = z.string().nullish().transform((v) => v ?? null);

const upstreamLeadSchema = z.object({
  lead_id: z.string(),
  company_name: z.string(),
  contact_name: text,
  email: text,
  phone: text,
  website: text,
  location: text,
  lead_type: z.string().nullish().transform((v) => v ?? 'Other'),
  industry: text,
  source_url: text,
  score: z.number().nullish().transform((v) => v ?? 0),
  lead_status: z.string().nullish(),
  created_at: z.string(),
});

const generationSchema = z.object({
  message: text,
  cities_searched: z.number().nullish().transform((v) => v ?? null),
  cities_total: z.number().nullish().transform((v) => v ?? null),
  next_run_at: text,
  started_at: text,
  finished_at: text,
});

const businessResponseSchema = z.object({
  data: z.object({
    business: z.object({
      lead_generation_status: z.string(),
      lead_generation: generationSchema,
    }),
    leads: z.array(upstreamLeadSchema),
    pagination: z.object({ total_pages: z.number().int() }),
  }),
});

const createResponseSchema = z.object({ data: z.object({ business_id: z.string().min(1) }) });

export interface SearchProgress {
  status: SearchStatus;
  message: string | null;
  citiesSearched: number | null;
  citiesTotal: number | null;
  nextRunAt: string | null;
  startedAt: string | null;
  finishedAt: string | null;
}

export interface SearchSnapshot {
  progress: SearchProgress;
  leads: Lead[];
}

function toLead(raw: z.infer<typeof upstreamLeadSchema>): Lead {
  const status = leadStatusSchema.safeParse(raw.lead_status);
  return {
    id: raw.lead_id,
    companyName: raw.company_name,
    contactName: raw.contact_name,
    email: raw.email,
    phone: raw.phone,
    website: raw.website,
    location: raw.location,
    leadType: raw.lead_type,
    industry: raw.industry,
    sourceUrl: raw.source_url,
    score: raw.score,
    status: status.success ? status.data : 'new',
    foundAt: raw.created_at,
  };
}

const unavailable = (message: string, status = 502): DomainError => new DomainError(ErrorCode.Internal, message, status);

// The only place that knows SellBird's wire format. The key never leaves the server.
@Injectable()
export class SellbirdClient {
  private readonly log = new Logger(SellbirdClient.name);
  private readonly baseUrl: string;
  private readonly apiKey: string | undefined;
  private readonly recent = new Map<string, { at: number; snapshot: SearchSnapshot }>();

  constructor(config: ConfigService<Env, true>) {
    this.baseUrl = config.get('SELLBIRD_URL', { infer: true }).replace(/\/+$/, '');
    this.apiKey = config.get('SELLBIRD_API_KEY', { infer: true });
  }

  get enabled(): boolean {
    return Boolean(this.apiKey);
  }

  async createBusiness(payload: Record<string, unknown>, idempotencyKey: string): Promise<string> {
    const body = await this.call('POST', '/api/v1/businesses', payload, idempotencyKey);
    return createResponseSchema.parse(body).data.business_id;
  }

  // Every lead of one search: the first page also carries the search progress.
  async fetchSnapshot(businessId: string): Promise<SearchSnapshot> {
    const now = Date.now();
    const cached = this.recent.get(businessId);
    if (cached && now - cached.at < SNAPSHOT_TTL_MS) return cached.snapshot;
    const snapshot = await this.readSnapshot(businessId);
    for (const [id, entry] of this.recent) if (now - entry.at >= SNAPSHOT_TTL_MS) this.recent.delete(id);
    this.recent.set(businessId, { at: now, snapshot });
    return snapshot;
  }

  private async readSnapshot(businessId: string): Promise<SearchSnapshot> {
    const first = await this.fetchPage(businessId, 1);
    const leads = [...first.leads];
    const pages = Math.min(first.totalPages, MAX_PAGES);
    for (let page = 2; page <= pages; page += 1) leads.push(...(await this.fetchPage(businessId, page)).leads);
    return { progress: first.progress, leads };
  }

  private async fetchPage(businessId: string, page: number) {
    const query = `?page=${page}&limit=${PAGE_LIMIT}`;
    const body = await this.call('GET', `/api/v1/businesses/${encodeURIComponent(businessId)}${query}`);
    const { business, leads, pagination } = businessResponseSchema.parse(body).data;
    const status = searchStatusSchema.safeParse(business.lead_generation_status);
    const generation = business.lead_generation;
    return {
      totalPages: pagination.total_pages,
      leads: leads.map(toLead),
      progress: {
        status: status.success ? status.data : 'processing',
        message: generation.message,
        citiesSearched: generation.cities_searched,
        citiesTotal: generation.cities_total,
        nextRunAt: generation.next_run_at,
        startedAt: generation.started_at,
        finishedAt: generation.finished_at,
      } satisfies SearchProgress,
    };
  }

  private async call(method: 'GET' | 'POST', path: string, body?: unknown, idempotencyKey?: string): Promise<unknown> {
    if (!this.apiKey) throw unavailable('The lead bot is not set up yet', 503);
    let response: Response;
    try {
      response = await fetch(`${this.baseUrl}${path}`, {
        method,
        signal: AbortSignal.timeout(TIMEOUT_MS),
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          Accept: 'application/json',
          ...(body !== undefined && { 'Content-Type': 'application/json' }),
          ...(idempotencyKey && { 'Idempotency-Key': idempotencyKey }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      });
    } catch (error) {
      this.log.warn(`SellBird ${method} ${path} did not answer: ${(error as Error).name}`);
      throw unavailable('The lead search service is not answering. Try again in a minute');
    }
    if (response.ok) return response.json();
    return this.fail(method, path, response);
  }

  private async fail(method: string, path: string, response: Response): Promise<never> {
    const detail = (await response.json().catch(() => null)) as { error?: { code?: string; message?: string } } | null;
    const code = detail?.error?.code ?? 'unknown';
    this.log.warn(`SellBird ${method} ${path} failed: ${response.status} ${code}`);
    if (response.status === 429) {
      throw new DomainError(ErrorCode.RateLimited, 'The lead search service is busy. Try again in a minute', 429);
    }
    if (response.status === 404) throw new DomainError(ErrorCode.NotFound, 'This lead search no longer exists', 404);
    if (response.status === 422 || response.status === 400) {
      throw new DomainError(ErrorCode.Validation, detail?.error?.message ?? 'The lead search was not accepted', 400);
    }
    throw unavailable('The lead search service had a problem. Try again in a minute');
  }
}
