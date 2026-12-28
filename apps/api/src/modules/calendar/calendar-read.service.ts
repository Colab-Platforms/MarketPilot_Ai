import { Injectable } from '@nestjs/common';
import {
  CALENDAR_MAX_RANGE_DAYS,
  ErrorCode,
  type Calendar,
  type CalendarQuery,
  type ReadyToSchedule,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { BrandProfileService } from '@/modules/brand';
import { postInclude, toPost, toPostMedia } from './post.mapper';
import { addDays, toLocal, toUtc } from './zoned-time';

const READY_LIMIT = 30;

@Injectable()
export class CalendarReadService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly profiles: BrandProfileService,
  ) {}

  async range(workspaceId: string, query: CalendarQuery): Promise<Calendar> {
    if (query.to < query.from || query.to > addDays(query.from, CALENDAR_MAX_RANGE_DAYS)) {
      throw new DomainError(ErrorCode.Validation, 'Ask for up to two months at a time', 400);
    }
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, workspaceId);
      const { timeZone } = await tx.brand.findUniqueOrThrow({ where: { id: brandId }, select: { timeZone: true } });
      const rows = await tx.post.findMany({
        where: {
          deletedAt: null,
          scheduledAt: { gte: toUtc(query.from, '00:00', timeZone), lt: toUtc(addDays(query.to, 1), '00:00', timeZone) },
        },
        orderBy: [{ scheduledAt: 'asc' }, { id: 'asc' }],
        include: postInclude,
      });
      const connected = await tx.socialConnection.count({ where: { brandId, status: 'connected' } });
      return {
        today: toLocal(new Date(), timeZone).day,
        timeZone,
        publishingAvailable: connected > 0,
        posts: rows.map((row) => toPost(row)),
      };
    });
  }

  // Unscheduled posts, and library files that no post uses yet.
  ready(workspaceId: string): Promise<ReadyToSchedule> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const posts = await tx.post.findMany({
        where: { deletedAt: null, scheduledAt: null },
        orderBy: { updatedAt: 'desc' },
        take: READY_LIMIT,
        include: postInclude,
      });
      const assets = await tx.asset.findMany({
        where: { deletedAt: null, posts: { none: { post: { deletedAt: null } } } },
        orderBy: { createdAt: 'desc' },
        take: READY_LIMIT,
        select: { id: true, kind: true, url: true, name: true, studioOutputId: true },
      });
      return {
        posts: posts.map((row) => toPost(row)),
        assets: assets.map((asset) => ({ ...toPostMedia(asset), name: asset.name })),
      };
    });
  }
}
