import { Injectable } from '@nestjs/common';
import {
  ErrorCode,
  type LeadScope,
  type LeadSearch,
  type LeadsQuery,
  type LeadsResponse,
  type LeadStatus,
  type LeadStatusResponse,
  type StartLeadSearchInput,
  type StartLeadSearchResponse,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import { EntitlementService } from '@/modules/billing';
import { BrandProfileService } from '@/modules/brand';
import type { AuthPrincipal } from '@/modules/identity';
import { leadsToCsv } from './lead-csv';
import { readLeads, saveLeads, setLeadStatus } from './lead-store';
import { buildLeadView, countByStatus } from './lead-view';
import { buildBusinessPayload, type BrandForLeads } from './search-payload';
import { SellbirdClient, type SearchProgress, type SearchSnapshot } from './sellbird.client';

interface SearchRow {
  id: string;
  sellbirdBusinessId: string | null;
  config: unknown;
  createdAt: Date;
}

type SearchConfig = {
  leadTypes: string[];
  scope: LeadScope;
  city: string | null;
  state: string | null;
  targetCount: number;
};

const UNAVAILABLE = 'The lead search service is not answering. Try again in a minute';

const EMPTY_COUNTS = countByStatus([]);

function summarise(row: SearchRow, progress: Partial<SearchProgress> = {}): LeadSearch {
  const config = row.config as SearchConfig;
  return {
    id: row.id,
    status: progress.status ?? 'pending',
    message: progress.message ?? null,
    leadTypes: config.leadTypes,
    scope: config.scope,
    city: config.city,
    state: config.state,
    targetCount: config.targetCount,
    citiesSearched: progress.citiesSearched ?? null,
    citiesTotal: progress.citiesTotal ?? null,
    nextRunAt: progress.nextRunAt ?? null,
    startedAt: progress.startedAt ?? null,
    finishedAt: progress.finishedAt ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}

// A search whose request to SellBird never succeeded; the owner starts it again.
const notStarted = (row: SearchRow): LeadSearch =>
  summarise(row, { status: 'failed', message: 'This search could not be started. Start it again.' });

@Injectable()
export class LeadsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly client: SellbirdClient,
    private readonly profile: BrandProfileService,
    private readonly entitlements: EntitlementService,
  ) {}

  async list(principal: AuthPrincipal, query: LeadsQuery): Promise<LeadsResponse> {
    const { workspaceId } = principal;
    const entitled = (await this.entitlements.of(workspaceId)).leadBot;
    const context = await this.prisma.withTenant(workspaceId, (tx) => this.loadContext(tx, workspaceId));
    const empty = (search: LeadSearch | null, locked = false): LeadsResponse => ({
      locked,
      stale: false,
      search,
      defaults: context.defaults,
      counts: EMPTY_COUNTS,
      leadTypes: [],
      total: 0,
      page: 1,
      pages: 1,
      pageSize: query.pageSize,
      leads: [],
    });
    if (!entitled) return empty(null, true);
    if (!context.search) return empty(null);
    if (!context.search.sellbirdBusinessId) return empty(notStarted(context.search));

    const { search } = context;
    const fresh = await this.refresh(workspaceId, search, context.search.sellbirdBusinessId);
    const leads = await this.prisma.withTenant(workspaceId, (tx) => readLeads(tx, context.brandId));
    if (!fresh && leads.length === 0) throw new DomainError(ErrorCode.Internal, UNAVAILABLE, 502);
    return {
      locked: false,
      stale: !fresh,
      search: summarise(search, fresh?.progress ?? { status: 'completed' }),
      defaults: context.defaults,
      ...buildLeadView(leads, query),
      pageSize: query.pageSize,
    };
  }

  // Copies the newest search's leads into our table. When SellBird cannot be reached the owner still sees the copy.
  private async refresh(
    workspaceId: string,
    search: SearchRow & { brandId: string },
    businessId: string,
  ): Promise<SearchSnapshot | null> {
    try {
      const snapshot = await this.client.fetchSnapshot(businessId);
      await this.prisma.withTenant(workspaceId, (tx) =>
        saveLeads(tx, { workspaceId, brandId: search.brandId, searchId: search.id }, snapshot.leads),
      );
      return snapshot;
    } catch (error) {
      if (error instanceof DomainError && error.status !== 404) return null;
      throw error;
    }
  }

  async startSearch(principal: AuthPrincipal, input: StartLeadSearchInput): Promise<StartLeadSearchResponse> {
    const { workspaceId, userId } = principal;
    await this.entitlements.assertLeadBot(workspaceId);
    if (!this.client.enabled) throw new DomainError(ErrorCode.Internal, 'The lead bot is not set up yet', 503);

    const { row, payload } = await this.prisma.withTenant(workspaceId, async (tx) => {
      const brandId = await this.profile.brandIdOf(tx, workspaceId);
      const brand = await this.readBrand(tx, brandId, userId);
      const config: SearchConfig = {
        leadTypes: input.leadTypes,
        scope: input.scope,
        city: input.city ?? null,
        state: input.state ?? null,
        targetCount: input.targetCount,
      };
      const created = await tx.leadSearch.create({
        data: { workspaceId, brandId, requestedByUserId: userId, config },
      });
      return { row: created, payload: buildBusinessPayload(brand, input) };
    });

    // The row id is the idempotency key: a retried call cannot create a second SellBird business.
    const businessId = await this.client.createBusiness(payload, row.id);
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.leadSearch.update({ where: { id: row.id }, data: { sellbirdBusinessId: businessId } }),
    );
    return { search: summarise({ ...row, sellbirdBusinessId: businessId }) };
  }

  async markLead(principal: AuthPrincipal, leadId: string, status: LeadStatus): Promise<LeadStatusResponse> {
    const { workspaceId } = principal;
    await this.entitlements.assertLeadBot(workspaceId);
    const found = await this.prisma.withTenant(workspaceId, async (tx) =>
      setLeadStatus(tx, await this.profile.brandIdOf(tx, workspaceId), leadId, status),
    );
    if (!found) throw new DomainError(ErrorCode.NotFound, 'This lead was not found', 404);
    return { id: leadId, status };
  }

  async exportCsv(principal: AuthPrincipal): Promise<string> {
    const { workspaceId } = principal;
    await this.entitlements.assertLeadBot(workspaceId);
    const leads = await this.prisma.withTenant(workspaceId, async (tx) =>
      readLeads(tx, await this.profile.brandIdOf(tx, workspaceId)),
    );
    if (leads.length === 0) throw new DomainError(ErrorCode.NotFound, 'There are no leads to download yet', 404);
    return leadsToCsv(leads);
  }

  private async loadContext(tx: TenantTx, workspaceId: string) {
    const brandId = await this.profile.brandIdOf(tx, workspaceId);
    const [search, profile] = await Promise.all([
      tx.leadSearch.findFirst({ where: { brandId }, orderBy: { createdAt: 'desc' } }),
      tx.brandProfile.findUnique({ where: { brandId }, select: { city: true, state: true } }),
    ]);
    return { brandId, search, defaults: { city: profile?.city ?? null, state: profile?.state ?? null } };
  }

  private async readBrand(tx: TenantTx, brandId: string, userId: string): Promise<BrandForLeads> {
    const [brand, user] = await Promise.all([
      tx.brand.findUniqueOrThrow({
        where: { id: brandId },
        select: { name: true, industry: true, websiteUrl: true, profile: true },
      }),
      tx.user.findUniqueOrThrow({ where: { id: userId }, select: { name: true } }),
    ]);
    const profile = brand.profile;
    const industry = brand.industry ?? profile?.category ?? null;
    return {
      ownerName: user.name,
      businessName: brand.name,
      businessType: profile?.category ?? industry ?? 'Business',
      website: brand.websiteUrl,
      description: profile?.description ?? null,
      industry,
      countryCode: profile?.country ?? 'IN',
      state: profile?.state ?? null,
      city: profile?.city ?? null,
      address: profile?.addressLine ?? null,
      serviceAreas: profile?.serviceAreas ?? [],
    };
  }
}
