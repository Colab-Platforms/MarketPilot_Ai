import { Inject, Injectable, Logger } from '@nestjs/common';
import type Redis from 'ioredis';
import { ErrorCode, contentLanguageFromCode, type CaptionSuggestions, type SuggestCaption } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import { REDIS } from '@/infra/redis';
import { AiService, LlmError } from '@/modules/ai';
import { BrandProfileService } from '@/modules/brand';
import { MemoryService } from '@/modules/memory';
import { assertCanEdit, formatFor } from './post-rules';
import type { PostActor } from './posts.service';

// Each request costs a model call; this stops a stuck button or a script running up the bill.
const HOURLY_LIMIT = 30;

const unavailable = () => new DomainError(ErrorCode.Internal, 'Caption writing is not available right now', 503);

@Injectable()
export class CaptionService {
  private readonly logger = new Logger(CaptionService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: BrandProfileService,
    private readonly memory: MemoryService,
    private readonly ai: AiService,
    @Inject(REDIS) private readonly redis: Redis | null,
  ) {}

  // Proposes only: nothing is saved until the owner puts it in a post.
  async suggest(actor: PostActor, input: SuggestCaption): Promise<CaptionSuggestions> {
    assertCanEdit(actor.role);
    if (!this.ai.available) throw unavailable();
    await this.assertWithinLimit(actor.workspaceId);

    const { brandId, format, media } = await this.prisma.withTenant(actor.workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, actor.workspaceId);
      return { brandId, ...(await this.describe(tx, brandId, input.assetIds)) };
    });
    const context = await this.memory.buildContext(actor.workspaceId, brandId, {
      objective: `Caption for a social media post. ${input.note} ${media.join(' ')}`.slice(0, 600),
      budgetTokens: 1_500,
    });

    try {
      const { options } = await this.ai.writeCaptions({
        contextText: context.text,
        platforms: input.platforms,
        format,
        media,
        note: input.note,
        language: input.language ?? contentLanguageFromCode(context.facts.find((f) => f.key === 'brand.language')?.value),
        wordsToAvoid: context.facts.filter((f) => f.key === 'wordsToAvoid').flatMap((f) => f.value.split(',')),
      });
      return { options };
    } catch (error) {
      if (!(error instanceof LlmError)) throw error;
      this.logger.warn(`Caption writing failed (${error.reason})`);
      throw unavailable();
    }
  }

  // The words we hold about each file: its name, and for a generated one what it was made from.
  private async describe(tx: TenantTx, brandId: string, assetIds: string[]) {
    const assets = await tx.asset.findMany({
      where: { id: { in: assetIds }, brandId, deletedAt: null },
      select: { kind: true, name: true, studioOutputId: true },
    });
    if (assets.length !== new Set(assetIds).size) {
      throw new DomainError(ErrorCode.Validation, 'A file in this post is not in your library', 400);
    }
    const outputIds = assets.flatMap((a) => (a.studioOutputId ? [a.studioOutputId] : []));
    const outputs = await tx.studioOutput.findMany({
      where: { id: { in: outputIds } },
      select: { id: true, generation: { select: { productName: true, input: true } } },
    });
    const media = assets.map((asset) => {
      const made = outputs.find((o) => o.id === asset.studioOutputId)?.generation;
      const input = made?.input as { brief?: unknown; headline?: unknown } | undefined;
      return [
        asset.kind === 'video' ? 'A video' : 'A picture',
        asset.name ? `file name: ${asset.name}` : null,
        made?.productName ? `product: ${made.productName}` : null,
        typeof input?.brief === 'string' ? `shows: ${input.brief.slice(0, 400)}` : null,
        typeof input?.headline === 'string' && input.headline ? `text on it: ${input.headline}` : null,
      ]
        .filter(Boolean)
        .join('; ');
    });
    return { format: formatFor(assets.map((a) => a.kind)), media };
  }

  private async assertWithinLimit(workspaceId: string): Promise<void> {
    if (this.redis?.status !== 'ready') return;
    const key = `caption:${workspaceId}:${Math.floor(Date.now() / 3_600_000)}`;
    const used = await this.redis.incr(key);
    if (used === 1) await this.redis.expire(key, 3_600);
    if (used > HOURLY_LIMIT) {
      throw new DomainError(ErrorCode.RateLimited, 'You have asked for many captions. Try again in an hour', 429);
    }
  }
}
