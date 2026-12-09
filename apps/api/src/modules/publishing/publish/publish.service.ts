import { Injectable, Logger } from '@nestjs/common';
import type { Prisma, PostTarget } from '@prisma/client';
import { POST_LATE_AFTER_MS, type PostPlatform } from '@marketpilot/contracts';
import { PrismaService } from '@/infra/prisma';
import { TokenCipher } from '../meta';
import { composeCaption } from './caption';
import { FacebookPublisher } from './facebook.publisher';
import { InstagramPublisher } from './instagram.publisher';
import { MetaApiError } from './meta-publish.api';
import type { PlatformPublisher, PublishJob, PublishOutcome } from './publish.types';

const MAX_ATTEMPTS = 3;
const BACKOFF_MS = 2 * 60_000;
const PLATFORM_NAME: Record<PostPlatform, string> = { instagram: 'Instagram', facebook: 'Facebook' };

const include = {
  post: { include: { media: { orderBy: { position: 'asc' }, include: { asset: { select: { kind: true, url: true } } } } } },
} satisfies Prisma.PostTargetInclude;

type LoadedTarget = Prisma.PostTargetGetPayload<{ include: typeof include }>;
type Settlement = Prisma.PostTargetUncheckedUpdateInput & { event: string; detail?: object };

// Runs one claimed target to a result. A post that may already be public is never sent twice:
// when Meta's answer is unknown the target fails and a person checks the Page (docs/CALENDAR.md section 4).
@Injectable()
export class PublishService {
  private readonly logger = new Logger(PublishService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: TokenCipher,
    private readonly facebook: FacebookPublisher,
    private readonly instagram: InstagramPublisher,
  ) {}

  async run(claimed: PostTarget): Promise<void> {
    const target = await this.prisma.withTenant(claimed.workspaceId, (tx) =>
      tx.postTarget.findUniqueOrThrow({ where: { id: claimed.id }, include }),
    );
    const skip = this.skipReason(target);
    if (skip) return this.settle(target, { status: 'missed', errorMessage: skip, leaseUntil: null, event: 'missed' });

    const connection = await this.prisma.withTenant(target.workspaceId, (tx) =>
      tx.socialConnection.findFirst({
        where: { brandId: target.post.brandId, platform: target.platform, status: 'connected' },
        orderBy: { createdAt: 'asc' },
      }),
    );
    if (!connection) {
      return this.fail(target, `Connect your ${PLATFORM_NAME[target.platform]} account in Settings, then schedule this post again.`, 'not_connected');
    }

    try {
      const outcome = await this.publisherFor(target.platform).publish(this.jobFor(target, connection), {
        containerCreated: async (containerId) => {
          await this.prisma.withTenant(target.workspaceId, (tx) => tx.postTarget.update({ where: { id: target.id }, data: { containerId } }));
        },
      });
      await this.settleOutcome(target, outcome);
    } catch (error) {
      await this.settleError(target, connection.id, error);
    }
  }

  private skipReason({ post }: LoadedTarget): string | null {
    if (post.approval !== 'approved' || post.approvedVersion !== post.version) return 'This post was not approved before its time.';
    if (!post.scheduledAt || Date.now() - post.scheduledAt.getTime() > POST_LATE_AFTER_MS) return 'This post missed its time by more than two hours.';
    return null;
  }

  private publisherFor(platform: PostPlatform): PlatformPublisher {
    return platform === 'instagram' ? this.instagram : this.facebook;
  }

  private jobFor(target: LoadedTarget, connection: { externalId: string; encryptedToken: string }): PublishJob {
    const { post } = target;
    return {
      format: post.format,
      media: post.media.map((item) => ({ kind: item.asset.kind, url: item.asset.url })),
      caption: composeCaption({
        caption: target.captionOverride ?? post.caption,
        hashtags: post.hashtags,
        linkUrl: post.linkUrl,
        platform: target.platform,
      }),
      firstComment: post.firstComment,
      accountId: connection.externalId,
      token: this.cipher.decrypt(connection.encryptedToken),
      containerId: target.containerId,
    };
  }

  private settleOutcome(target: LoadedTarget, outcome: PublishOutcome): Promise<void> {
    if (outcome.state === 'published') {
      return this.settle(target, {
        status: 'published',
        platformPostId: outcome.platformPostId,
        permalink: outcome.permalink,
        publishedAt: new Date(),
        errorCode: null,
        errorMessage: null,
        leaseUntil: null,
        event: 'published',
      });
    }
    // Still processing: look again later. Waiting is not an attempt, so it does not use up retries.
    return this.settle(target, {
      status: 'retry_wait',
      dueAt: new Date(Date.now() + outcome.retryInMs),
      attempts: { decrement: 1 },
      containerId: outcome.containerId,
      leaseUntil: null,
      event: 'processing',
    });
  }

  private async settleError(target: LoadedTarget, connectionId: string, error: unknown): Promise<void> {
    if (!(error instanceof MetaApiError)) {
      this.logger.error(`Publishing target ${target.id} crashed (${error instanceof Error ? error.message : 'unknown'})`);
      return this.fail(target, 'Something went wrong while posting. Try again.', 'internal');
    }
    if (error.failure === 'auth') {
      await this.prisma.withTenant(target.workspaceId, (tx) =>
        tx.socialConnection.update({ where: { id: connectionId }, data: { status: 'expired' } }),
      );
      return this.fail(target, `Your ${PLATFORM_NAME[target.platform]} connection expired. Reconnect it in Settings, then schedule this post again.`, 'auth');
    }
    if (error.failure === 'transient' && target.attempts < MAX_ATTEMPTS) {
      return this.settle(target, {
        status: 'retry_wait',
        dueAt: new Date(Date.now() + BACKOFF_MS * target.attempts),
        errorCode: 'transient',
        errorMessage: error.message,
        leaseUntil: null,
        event: 'retry_scheduled',
        detail: { attempt: target.attempts },
      });
    }
    if (error.failure === 'unknown') {
      return this.fail(target, `We could not confirm whether this reached ${PLATFORM_NAME[target.platform]}. Check your Page before posting again.`, 'unknown');
    }
    return this.fail(target, error.message, error.failure);
  }

  private fail(target: LoadedTarget, message: string, code: string): Promise<void> {
    return this.settle(target, { status: 'failed', errorCode: code, errorMessage: message, leaseUntil: null, event: 'publish_failed', detail: { code } });
  }

  private settle(target: LoadedTarget, { event, detail, ...data }: Settlement): Promise<void> {
    return this.prisma.withTenant(target.workspaceId, async (tx) => {
      await tx.postTarget.update({ where: { id: target.id }, data });
      await tx.postEvent.create({
        data: {
          workspaceId: target.workspaceId,
          postId: target.postId,
          actorUserId: null,
          type: event,
          version: target.post.version,
          detail: { platform: target.platform, ...detail } as Prisma.InputJsonValue,
        },
      });
    });
  }
}
