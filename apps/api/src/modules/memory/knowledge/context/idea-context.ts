import { Injectable } from '@nestjs/common';
import { contentLanguageFromCode, type ReelLanguage } from '@marketpilot/contracts';
import { PrismaService } from '@/infra/prisma';
import { marketOf, type Market } from '@/modules/ai';
import { BrandProfileService } from '@/modules/brand';
import { ContextBuilder, price } from './context-builder';
import { confirmedFacts, confirmedList, confirmedText, fieldsOf } from './profile-facts';

const IDEA_CONTEXT_TOKENS = 1_200;
const OBJECTIVE = 'Daily social media post and reel ideas: offers, products, audience, brand voice and what makes the business different';
const MAX_COMPETITORS = 5;
const DESCRIPTION_CHARS = 240;

export interface IdeaProduct {
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  price: string | null;
  // The owner's best seller (the star in Brand profile).
  featured: boolean;
  inStock: boolean;
  hasPhotos: boolean;
}

export interface IdeaCompetitor {
  id: string;
  name: string;
  positioning: string | null;
  priceRange: string | null;
  offerings: string[];
}

export interface IdeaContext {
  brandName: string;
  contextText: string;
  category: string | null;
  market: Market;
  defaultLanguage: ReelLanguage;
  products: IdeaProduct[];
  competitors: IdeaCompetitor[];
}

const isFeatured = (attributes: unknown) =>
  typeof attributes === 'object' && attributes !== null && (attributes as { featured?: unknown }).featured === true;

// The Business Brain as the daily ideas job sees it: who the brand is, every live product with
// what decides which ones get a slot today, and the competitors the owner confirmed.
@Injectable()
export class IdeaContextReader {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: BrandProfileService,
    private readonly contexts: ContextBuilder,
  ) {}

  async read(workspaceId: string, brandId: string): Promise<IdeaContext> {
    const [records, context] = await Promise.all([
      this.prisma.withTenant(workspaceId, async (tx) => {
        const [profile, products, competitors] = await Promise.all([
          this.profiles.read(tx, workspaceId),
          tx.brandProduct.findMany({
            where: { brandId, status: { in: ['verified', 'candidate'] } },
            orderBy: { createdAt: 'asc' },
          }),
          tx.brandCompetitor.findMany({
            where: { brandId, status: 'verified' },
            orderBy: { updatedAt: 'desc' },
            take: MAX_COMPETITORS,
          }),
        ]);
        return { profile, products, competitors };
      }),
      this.contexts.build(workspaceId, brandId, {
        objective: OBJECTIVE,
        budgetTokens: IDEA_CONTEXT_TOKENS,
        withCatalogue: false,
      }),
    ]);

    const fields = fieldsOf(records.profile);
    const category = confirmedFacts(fields, ['category', 'subcategory'])
      .map((f) => f.value)
      .join(', ');
    return {
      brandName: records.profile.brand.name,
      contextText: context.text,
      category: category || null,
      market: marketOf({
        city: confirmedText(fields, 'city'),
        country: confirmedText(fields, 'country'),
        serviceAreas: confirmedList(fields, 'serviceAreas'),
        audienceLocations: confirmedList(fields, 'audienceLocations'),
        salesChannels: confirmedList(fields, 'salesChannels'),
        operatingModel: confirmedText(fields, 'operatingModel'),
        onlineStoreUrl: confirmedText(fields, 'onlineStoreUrl'),
      }),
      defaultLanguage: contentLanguageFromCode(confirmedText(fields, 'brand.language')),
      products: records.products.map((p) => ({
        id: p.id,
        name: p.name,
        category: p.category,
        description: p.description ? p.description.slice(0, DESCRIPTION_CHARS) : null,
        price: price(p.priceMinor, p.currency),
        featured: isFeatured(p.attributes),
        inStock: p.availability !== 'out_of_stock',
        hasPhotos: p.imageUrls.some((url) => url.startsWith('https://')),
      })),
      competitors: records.competitors.map((c) => ({
        id: c.id,
        name: c.name,
        positioning: c.positioning ?? c.summary,
        priceRange: c.priceRange,
        offerings: c.offerings.slice(0, 5),
      })),
    };
  }
}
