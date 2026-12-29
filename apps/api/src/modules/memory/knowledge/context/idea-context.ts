import { Injectable } from '@nestjs/common';
import { contentLanguageFromCode, type ReelLanguage } from '@marketpilot/contracts';
import { PrismaService } from '@/infra/prisma';
import { marketOf, type Market } from '@/modules/ai';
import { BrandProfileService } from '@/modules/brand';
import { readActiveStrategy, type ActiveStrategy } from '../../strategy/strategy-context';
import { ContextBuilder } from './context-builder';
import { listOfferings, type Offering } from './offering';
import { confirmedFacts, confirmedList, confirmedText, fieldsOf } from './profile-facts';

const IDEA_CONTEXT_TOKENS = 1_200;
const OBJECTIVE = 'Daily social media post and reel ideas: offers, products, audience, brand voice and what makes the business different';
const MAX_COMPETITORS = 5;
const DESCRIPTION_CHARS = 240;

export type IdeaOffering = Omit<Offering, 'imageUrls'> & { hasPhotos: boolean };

export interface IdeaContextOptions {
  // Only these products and services are used; empty or absent means all of them.
  productIds?: string[];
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
  offerings: IdeaOffering[];
  competitors: IdeaCompetitor[];
  // Null until a content strategy is approved.
  strategy: ActiveStrategy | null;
}

// The Business Brain as the daily ideas job sees it: who the brand is, every live product and
// service with what decides which ones get a slot today, and the competitors the owner confirmed.
@Injectable()
export class IdeaContextReader {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: BrandProfileService,
    private readonly contexts: ContextBuilder,
  ) {}

  // `productIds` limits the ideas to those products; the objective names them so retrieval stays on them.
  async read(workspaceId: string, brandId: string, options: IdeaContextOptions = {}): Promise<IdeaContext> {
    const records = await this.prisma.withTenant(workspaceId, async (tx) => {
      const [profile, offerings, competitors, strategy] = await Promise.all([
        this.profiles.read(tx, workspaceId),
        listOfferings(tx, brandId),
        tx.brandCompetitor.findMany({
          where: { brandId, status: 'verified' },
          orderBy: { updatedAt: 'desc' },
          take: MAX_COMPETITORS,
        }),
        readActiveStrategy(tx, brandId),
      ]);
      return { profile, offerings, competitors, strategy };
    });
    const chosen = options.productIds?.length ? records.offerings.filter((o) => options.productIds!.includes(o.id)) : records.offerings;
    const objective = chosen.length && options.productIds?.length
      ? `${OBJECTIVE}. Only these products and services: ${chosen.map((o) => o.name).join(', ')}`
      : OBJECTIVE;
    const context = await this.contexts.build(workspaceId, brandId, {
      objective,
      budgetTokens: IDEA_CONTEXT_TOKENS,
      withCatalogue: false,
    });

    const fields = fieldsOf(records.profile);
    const category = confirmedFacts(fields, ['category', 'subcategory'])
      .map((f) => f.value)
      .join(', ');
    return {
      strategy: records.strategy,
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
      offerings: chosen.map(({ imageUrls, ...offering }) => ({
        ...offering,
        description: offering.description ? offering.description.slice(0, DESCRIPTION_CHARS) : null,
        hasPhotos: imageUrls.length > 0,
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
