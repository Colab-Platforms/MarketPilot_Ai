import { randomUUID } from 'node:crypto';
import { Inject, Injectable, Logger } from '@nestjs/common';
import type Redis from 'ioredis';
import {
  ErrorCode,
  contentLanguageFromCode,
  type CaptionRewrite,
  type CaptionSuggestions,
  type RewriteCaption,
  type SuggestCaption,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { CreditService, EntitlementService, costOf } from '@/modules/billing';
import { PrismaService } from '@/infra/prisma';
import { REDIS } from '@/infra/redis';
import { AiService, LlmError } from '@/modules/ai';
import { BrandProfileService } from '@/modules/brand';
import { MemoryService } from '@/modules/memory';
import { captionSubject } from './caption-subject';
import { assertCanEdit, assertChangeable } from './post-rules';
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
    private readonly entitlements: EntitlementService,
    private readonly credits: CreditService,
    @Inject(REDIS) private readonly redis: Redis | null,
  ) {}

  // Proposes only: nothing is saved until the owner puts it in a post.
  async suggest(actor: PostActor, input: SuggestCaption): Promise<CaptionSuggestions> {
    assertCanEdit(actor.role);
    if (!this.ai.available) throw unavailable();
    await this.entitlements.assertAiCaptions(actor.workspaceId);
    await this.credits.assertCanSpend(actor.workspaceId);
    await this.assertWithinLimit(actor.workspaceId);

    const { brandId, format, media, imageUrls, productIds } = await this.prisma.withTenant(actor.workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, actor.workspaceId);
      return { brandId, ...(await captionSubject(tx, brandId, input.assetIds)) };
    });
    const context = await this.memory.buildContext(actor.workspaceId, brandId, {
      objective: `Caption for a social media post. ${input.note} ${media.join(' ')}`.slice(0, 600),
      budgetTokens: 1_500,
      // Other products would pull the caption away from the one in the picture.
      productIds: productIds.length ? productIds : undefined,
    });

    try {
      const { options, usage } = await this.ai.writeCaptions({
        contextText: context.text,
        platforms: input.platforms,
        format,
        media,
        imageUrls,
        note: input.note,
        language: input.language ?? contentLanguageFromCode(context.facts.find((f) => f.key === 'brand.language')?.value),
        wordsToAvoid: wordsToAvoidOf(context.facts),
      });
      await this.credits.meter({
        workspaceId: actor.workspaceId,
        feature: 'caption',
        costUsd: costOf(usage),
        key: `caption:${randomUUID()}`,
      });
      return { options };
    } catch (error) {
      if (!(error instanceof LlmError)) throw error;
      this.logger.warn(`Caption writing failed (${error.reason})`);
      throw unavailable();
    }
  }

  // Rewrites the caption of one planner post. Proposes only: the caller applies it through the post's own update,
  // which checks the version, so nothing here writes to the post.
  async rewrite(actor: PostActor, postId: string, input: RewriteCaption): Promise<CaptionRewrite> {
    assertCanEdit(actor.role);
    if (!this.ai.available) throw unavailable();
    await this.entitlements.assertAiCaptions(actor.workspaceId);
    await this.credits.assertCanSpend(actor.workspaceId);
    await this.assertWithinLimit(actor.workspaceId);

    const { brandId, post, subject } = await this.prisma.withTenant(actor.workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, actor.workspaceId);
      const post = await tx.post.findFirst({
        where: { id: postId, workspaceId: actor.workspaceId, brandId, deletedAt: null },
        include: {
          media: { orderBy: { position: 'asc' }, select: { assetId: true } },
          targets: { select: { platform: true, status: true } },
        },
      });
      if (!post) throw new DomainError(ErrorCode.NotFound, 'That post was not found', 404);
      if (post.source !== 'planner') {
        throw new DomainError(ErrorCode.Conflict, 'Only posts from Plan my week can be rewritten here', 409);
      }
      if (post.version !== input.version) {
        // The owner may have changed it themselves, so the message does not blame someone else.
        throw new DomainError(ErrorCode.Conflict, 'This post changed since you opened it. Reopen it and try again', 409);
      }
      assertChangeable(post.targets);
      const subject = await captionSubject(
        tx,
        brandId,
        post.media.map((item) => item.assetId),
      );
      return { brandId, post, subject };
    });

    const context = await this.memory.buildContext(actor.workspaceId, brandId, {
      objective: `Rewrite the caption of a social media post. ${input.instruction}`.slice(0, 600),
      budgetTokens: 1_500,
      productIds: subject.productIds.length ? subject.productIds : undefined,
    });

    try {
      const { options, usage } = await this.ai.writeCaptions({
        contextText: context.text,
        platforms: post.targets.map((target) => target.platform),
        format: subject.format,
        media: subject.media,
        imageUrls: subject.imageUrls,
        note: input.instruction,
        current: { caption: post.caption, hashtags: post.hashtags },
        language: contentLanguageFromCode(context.facts.find((f) => f.key === 'brand.language')?.value),
        wordsToAvoid: wordsToAvoidOf(context.facts),
      });
      const option = options[0];
      if (!option) throw unavailable();
      // Charged once per request: a retry sends the same requestId, and the ledger ignores a repeated key.
      await this.credits.meter({
        workspaceId: actor.workspaceId,
        feature: 'caption',
        costUsd: costOf(usage),
        key: `caption-rewrite:${input.requestId}`,
      });
      return { caption: option.caption, hashtags: option.hashtags };
    } catch (error) {
      if (!(error instanceof LlmError)) throw error;
      this.logger.warn(`Caption rewrite failed (${error.reason})`);
      throw unavailable();
    }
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

// Words the brand has asked the model never to use.
function wordsToAvoidOf(facts: { key: string; value: string }[]): string[] {
  return facts.filter((f) => f.key === 'wordsToAvoid').flatMap((f) => f.value.split(','));
}
