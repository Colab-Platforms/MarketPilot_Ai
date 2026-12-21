import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/infra/prisma';
import { TokenCipher } from '../meta';
import { MetaApiError } from '../publish';
import { FacebookInsights } from './facebook.insights';
import { InstagramInsights } from './instagram.insights';
import type { PlatformInsights } from './insights.types';

export interface DueTarget {
  id: string;
  workspaceId: string;
  platform: 'instagram' | 'facebook';
  platformPostId: string;
  post: { brandId: string };
}

// Refreshes the numbers for one published target. A failure here never touches the post itself.
@Injectable()
export class MetricsService {
  private readonly logger = new Logger(MetricsService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly cipher: TokenCipher,
    private readonly facebook: FacebookInsights,
    private readonly instagram: InstagramInsights,
  ) {}

  async refresh(target: DueTarget): Promise<void> {
    const connection = await this.prisma.withTenant(target.workspaceId, (tx) =>
      tx.socialConnection.findFirst({
        where: { brandId: target.post.brandId, platform: target.platform, status: 'connected' },
        orderBy: { createdAt: 'asc' },
      }),
    );
    if (!connection) return;
    try {
      const source: PlatformInsights = target.platform === 'instagram' ? this.instagram : this.facebook;
      const counts = await source.fetch(target.platformPostId, this.cipher.decrypt(connection.encryptedToken));
      const fetchedAt = new Date();
      await this.prisma.withTenant(target.workspaceId, (tx) =>
        tx.postMetric.upsert({
          where: { postTargetId: target.id },
          create: { workspaceId: target.workspaceId, postTargetId: target.id, fetchedAt, ...counts },
          update: { fetchedAt, ...counts },
        }),
      );
    } catch (error) {
      if (error instanceof MetaApiError && error.failure === 'auth') {
        await this.prisma.withTenant(target.workspaceId, (tx) =>
          tx.socialConnection.update({ where: { id: connection.id }, data: { status: 'expired' } }),
        );
      }
      this.logger.warn(`Metrics for target ${target.id} not refreshed (${error instanceof Error ? error.message : 'unknown'})`);
    }
  }
}
