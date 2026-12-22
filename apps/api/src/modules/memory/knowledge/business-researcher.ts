import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { SCAN_FIELD_LABELS, SCAN_PROFILE_FIELDS, type ScanProfileField } from '@marketpilot/contracts';
import { AiService, type BusinessResearchResult } from '@/modules/ai';
import { LlmError, type LlmFailure } from '@/infra/llm-providers';
import { PrismaService, type TenantTx } from '@/infra/prisma';

const RESEARCH_PREFIX = 'research:';
const RESEARCH_SOURCE_URI = 'research:web';
const FIELD_TRUST = 0.5;
const OFFERING_TRUST = 0.45;

// A scan row needs a URL, so a lookup by name and city gets a key from both: changing either
// one starts a fresh lookup instead of reusing the old result.
export function researchKey(brandName: string, city: string | null): string {
  const slug = (value: string) => value.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '');
  return `${RESEARCH_PREFIX}${slug(brandName)}:${slug(city ?? '')}`;
}

export const isResearchKey = (url: string) => url.startsWith(RESEARCH_PREFIX);

// Owners see one calm sentence; the real reason goes to the server log.
const FAILURE_MESSAGES: Record<LlmFailure, string> = {
  unavailable: 'Looking up your business online is not set up yet. You can add your details yourself.',
  auth: 'Looking up your business online is unavailable right now. You can add your details yourself.',
  insufficient_credits: 'Looking up your business online is unavailable right now. You can add your details yourself.',
  no_provider: 'Looking up your business online is unavailable right now. You can add your details yourself.',
  rate_limited: 'Looking up your business is busy. Try again in a minute, or add your details yourself.',
  timeout: 'Looking up your business took too long. Try again, or add your details yourself.',
  invalid_output: 'We could not make sense of what we found. Try again, or add your details yourself.',
  incompatible_keyframe: 'Looking up your business online is unavailable right now. You can add your details yourself.',
  cancelled: 'The lookup was stopped. Try again, or add your details yourself.',
  upstream: 'Looking up your business online is unavailable right now. You can add your details yourself.',
};
// Names repeat across cities ("DC Chinese" exists in Pune, Delhi and Washington), so a lookup without a city is a guess.
const NEEDS_CITY_MESSAGE = 'Add your city so we can find the right business. Go back, fill in your city, and try again.';
const NOT_FOUND_MESSAGE =
  'We could not find a business that clearly matches this name and city. Check the spelling, add your city, or add your details yourself.';

@Injectable()
export class BusinessResearcher {
  private readonly logger = new Logger(BusinessResearcher.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
  ) {}

  // Never throws: every outcome closes the scan row so the owner is never left waiting.
  async run(workspaceId: string, brandId: string, scanId: string): Promise<void> {
    try {
      await this.prisma.withTenant(workspaceId, (tx) =>
        tx.websiteScan.update({ where: { id: scanId }, data: { status: 'running', startedAt: new Date(), config: { stage: 'understanding' } } }),
      );
      if (!this.ai.available) return await this.fail(workspaceId, scanId, 'unavailable', FAILURE_MESSAGES.unavailable);

      const context = await this.prisma.withTenant(workspaceId, async (tx) => {
        const brand = await tx.brand.findUniqueOrThrow({ where: { id: brandId } });
        const profile = await tx.brandProfile.findUnique({ where: { brandId } });
        const existing = Object.fromEntries(
          SCAN_PROFILE_FIELDS.map((field) => [field, (profile?.[field] as string | null | undefined) ?? null]),
        ) as Partial<Record<ScanProfileField, string | null>>;
        return { brandName: brand.name, city: profile?.city ?? null, existing };
      });

      if (!context.city?.trim()) {
        await this.prisma.withTenant(workspaceId, (tx) =>
          tx.websiteScan.update({
            where: { id: scanId },
            data: { status: 'partial', errorMessage: NEEDS_CITY_MESSAGE, config: { stage: 'done' }, finishedAt: new Date() },
          }),
        );
        return;
      }

      const result = await this.ai.researchBusiness(context);
      await this.prisma.withTenant(workspaceId, (tx) => this.persist(tx, workspaceId, brandId, scanId, result));
    } catch (error) {
      const reason: LlmFailure = error instanceof LlmError ? error.reason : 'upstream';
      this.logger.warn(`Business lookup failed (${reason}): ${error instanceof Error ? error.message : 'unknown'}`);
      await this.fail(workspaceId, scanId, reason, FAILURE_MESSAGES[reason]).catch(() => undefined);
    }
  }

  private async persist(
    tx: TenantTx,
    workspaceId: string,
    brandId: string,
    scanId: string,
    result: BusinessResearchResult,
  ): Promise<void> {
    const { match } = result;
    const usage = {
      status: 'ok',
      message: null,
      suggestions: result.fields.length + result.social.length + result.offerings.length,
      model: result.usage.model,
      promptTokens: result.usage.promptTokens,
      completionTokens: result.usage.completionTokens,
      costUsd: result.usage.costUsd,
      promptVersion: result.promptVersion,
    };
    if (!match) {
      await tx.websiteScan.update({
        where: { id: scanId },
        data: {
          status: 'partial',
          errorMessage: NOT_FOUND_MESSAGE,
          completeness: { research: { match: null, sources: result.sources.length }, ai: usage } as Prisma.InputJsonValue,
          config: { stage: 'done' },
          finishedAt: new Date(),
        },
      });
      return;
    }

    const source = await tx.knowledgeSource.upsert({
      where: { brandId_kind_uri: { brandId, kind: 'integration', uri: RESEARCH_SOURCE_URI } },
      create: { workspaceId, brandId, kind: 'integration', uri: RESEARCH_SOURCE_URI, label: 'Web lookup', lastFetchedAt: new Date() },
      update: { lastFetchedAt: new Date() },
    });
    const previous = await tx.knowledgeDocument.findFirst({
      where: { sourceId: source.id, canonicalUrl: RESEARCH_SOURCE_URI },
      orderBy: { version: 'desc' },
    });
    await tx.knowledgeDocument.updateMany({
      where: { sourceId: source.id, canonicalUrl: RESEARCH_SOURCE_URI, state: 'active' },
      data: { state: 'superseded' },
    });
    // Holds no text: the lookup's findings become searchable memory only after the owner approves them.
    const document = await tx.knowledgeDocument.create({
      data: {
        workspaceId,
        brandId,
        sourceId: source.id,
        scanId,
        url: match.sourceUrl,
        canonicalUrl: RESEARCH_SOURCE_URI,
        pageType: 'other',
        title: match.name,
        contentHash: scanId,
        version: (previous?.version ?? 0) + 1,
        fetchedAt: new Date(),
      },
    });

    // A new lookup replaces what was proposed before; approved facts are untouched.
    await tx.knowledgeExtraction.updateMany({ where: { brandId, status: 'candidate' }, data: { status: 'stale' } });
    const base = { workspaceId, brandId, documentId: document.id, method: 'web_research', schemaVersion: 1, model: result.usage.model, promptVersion: result.promptVersion };
    await tx.knowledgeExtraction.createMany({
      data: [
        ...result.fields.map(({ field, value }) => ({
          ...base,
          kind: 'business_profile' as const,
          payload: { field, label: SCAN_FIELD_LABELS[field], value, sourceUrl: match.sourceUrl } as Prisma.InputJsonValue,
          sourceTrust: FIELD_TRUST,
        })),
        ...result.social.map((link) => ({
          ...base,
          kind: 'social_link' as const,
          payload: { ...link, sourceUrl: match.sourceUrl } as Prisma.InputJsonValue,
          sourceTrust: FIELD_TRUST,
        })),
        ...result.offerings.map(({ kind, ...offering }) => ({
          ...base,
          kind,
          payload: { ...offering } as Prisma.InputJsonValue,
          sourceTrust: OFFERING_TRUST,
        })),
      ],
    });

    const found = usage.suggestions;
    await tx.websiteScan.update({
      where: { id: scanId },
      data: {
        sourceId: source.id,
        status: found > 0 ? 'completed' : 'partial',
        errorMessage: found > 0 ? null : NOT_FOUND_MESSAGE,
        completeness: {
          research: { match, sources: result.sources.length },
          profileFields: result.fields.length,
          socialLinks: result.social.length,
          products: result.offerings.filter((o) => o.kind === 'product').length,
          services: result.offerings.filter((o) => o.kind === 'service').length,
          aiSuggestions: 0,
          ai: usage,
        } as unknown as Prisma.InputJsonValue,
        config: { stage: 'done' },
        finishedAt: new Date(),
      },
    });
  }

  private async fail(workspaceId: string, scanId: string, code: string, message: string): Promise<void> {
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.websiteScan.update({
        where: { id: scanId },
        data: { status: 'failed', errorCode: code, errorMessage: message, finishedAt: new Date() },
      }),
    );
  }
}
