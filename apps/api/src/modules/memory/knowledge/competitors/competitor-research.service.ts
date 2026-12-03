import { Injectable, Logger } from '@nestjs/common';
import { competitorProfileSchema, ErrorCode, type CompetitorProfile } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';
import {
  AiService,
  COMPETITOR_PROFILE_JSON_SCHEMA,
  COMPETITOR_PROFILE_MAX_TOKENS,
  COMPETITOR_PROFILE_SCHEMA_NAME,
  COMPETITOR_PROFILE_SYSTEM_PROMPT,
  buildCompetitorProfilePrompt,
  competitorProfileAnswerSchema,
  verifyCompetitorProfile,
} from '@/modules/ai';
import { CrawlerPort } from '../crawler/crawler.port';
import { RESEARCH_STALE_AFTER_MS } from './competitor-mapping';
import { readSite, type CompetitorSite } from './competitor-site';
import { findProductImage } from './product-images';

const MAX_PRODUCTS = 8;

const rupees = (minor: number) => `₹${(minor / 100).toLocaleString('en-IN')}`;

// Reads a competitor's own website the first time the owner opens them. Public pages only.
@Injectable()
export class CompetitorResearchService {
  private readonly logger = new Logger(CompetitorResearchService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly crawler: CrawlerPort,
  ) {}

  async start(workspaceId: string, brandId: string, id: string, again = false): Promise<void> {
    if (!this.ai.available) throw new DomainError(ErrorCode.Conflict, 'Competitor research is not set up yet', 409);
    const target = await this.prisma.withTenant(workspaceId, async (tx) => {
      const row = await tx.brandCompetitor.findFirst({ where: { id, brandId } });
      if (!row) throw new DomainError(ErrorCode.NotFound, 'That competitor was not found', 404);
      if (!row.websiteUrl) throw new DomainError(ErrorCode.Conflict, 'Add their website first', 409);
      // One conditional write, so two open popups cannot start two paid runs.
      const { count } = await tx.brandCompetitor.updateMany({
        where: {
          id,
          OR: [
            { researchStatus: null },
            { researchStatus: 'failed' },
            // The owner asked for a fresh read.
            ...(again ? [{ researchStatus: 'completed' as const }] : []),
            { researchStatus: 'running', researchStartedAt: { lt: new Date(Date.now() - RESEARCH_STALE_AFTER_MS) } },
          ],
        },
        data: { researchStatus: 'running', researchStartedAt: new Date() },
      });
      return count > 0 ? { name: row.name, websiteUrl: row.websiteUrl } : null;
    });
    if (!target) return;

    // Runs in the API process, like discovery, until queues ship.
    void this.execute(workspaceId, id, target).catch((error: unknown) => {
      this.logger.warn(`Competitor research ${id} failed: ${error instanceof Error ? error.message : 'unknown'}`);
      return this.save(workspaceId, id, target.websiteUrl, null);
    });
  }

  private async execute(workspaceId: string, id: string, target: { name: string; websiteUrl: string }): Promise<void> {
    const site = await readSite(this.crawler, target.websiteUrl);
    const profile = await this.describe(target.name, site);
    await this.save(workspaceId, id, target.websiteUrl, profile);
  }

  private async describe(name: string, site: CompetitorSite): Promise<CompetitorProfile> {
    const [{ data }, products] = await Promise.all([
      this.ai.structured('competitors.profile', {
        system: COMPETITOR_PROFILE_SYSTEM_PROMPT,
        user: buildCompetitorProfilePrompt(name, site.pages),
        schemaName: COMPETITOR_PROFILE_SCHEMA_NAME,
        jsonSchema: COMPETITOR_PROFILE_JSON_SCHEMA,
        schema: competitorProfileAnswerSchema,
        maxOutputTokens: COMPETITOR_PROFILE_MAX_TOKENS,
      }),
      this.products(name, site),
    ]);
    return competitorProfileSchema.parse({
      ...verifyCompetitorProfile(data, site.pages),
      colors: site.colors,
      socials: site.socials,
      sellsOn: site.sellsOn,
      products: await Promise.all(
        products.slice(0, MAX_PRODUCTS).map(async (product) => ({
          ...product,
          imageUrl:
            product.imageUrl ?? (await findProductImage(this.crawler, product.name, site.images, site.links)),
        })),
      ),
    });
  }

  // A published catalogue is exact and free; the model reads pages only without one.
  private async products(name: string, site: CompetitorSite): Promise<CompetitorProfile['products']> {
    if (site.catalogue.length > 0) {
      return site.catalogue.map((p) => ({
        name: p.name,
        category: p.category ?? null,
        // Prices are shown in rupees, so one in another currency is left out.
        price: p.priceMinor !== undefined && p.currency === 'INR' ? rupees(p.priceMinor) : null,
        imageUrl: p.imageUrl ?? null,
      }));
    }
    const extracted = await this.ai.suggestProducts({ pages: site.pages, brandName: name });
    return (extracted?.products ?? []).map((p) => ({
      name: p.name,
      category: p.category ?? null,
      price: p.priceMinor === undefined || p.priceMinor === null ? null : rupees(p.priceMinor),
      imageUrl: p.imageUrl ?? null,
    }));
  }

  // Dropped if the website changed while we were reading the old one.
  private async save(workspaceId: string, id: string, websiteUrl: string, profile: CompetitorProfile | null): Promise<void> {
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.brandCompetitor.updateMany({
        where: { id, websiteUrl, researchStatus: 'running' },
        data: profile
          ? { profile, researchStatus: 'completed', researchedAt: new Date() }
          : { researchStatus: 'failed' },
      }),
    );
  }
}
