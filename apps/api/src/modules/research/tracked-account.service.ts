import { Injectable, Logger } from '@nestjs/common';
import { ErrorCode, MAX_TRACKED_ACCOUNTS, type PostFormat, type TrackingOverview } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { InstagramDiscoveryService, type DiscoveredAccount } from '@/modules/publishing';
import { accountStats, postingGrid, windowStart } from './account-stats';

const TOP_POSTS = 6;
// A manual refresh sooner than this would only spend the Meta rate limit.
const MIN_REFRESH_GAP_MS = 10 * 60_000;

export interface AccountRef {
  id: string;
  workspaceId: string;
  brandId: string;
  username: string;
}

const notFound = () => new DomainError(ErrorCode.NotFound, 'That account is not being tracked', 404);

@Injectable()
export class TrackedAccountService {
  private readonly logger = new Logger(TrackedAccountService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly instagram: InstagramDiscoveryService,
  ) {}

  async overview(workspaceId: string, brandId: string, days: number, now = new Date()): Promise<TrackingOverview> {
    const since = windowStart(now, days);
    const [ownUsername, accounts] = await Promise.all([
      this.instagram.ownUsername(workspaceId, brandId),
      this.prisma.withTenant(workspaceId, (tx) =>
        tx.trackedAccount.findMany({
          where: { workspaceId, brandId },
          orderBy: [{ isOwn: 'desc' }, { createdAt: 'asc' }],
          include: {
            snapshots: { where: { day: { gte: since } }, orderBy: { day: 'asc' } },
            posts: { where: { postedAt: { gte: since } }, orderBy: { postedAt: 'desc' } },
          },
        }),
      ),
    ]);
    const theirs = accounts.filter((a) => !a.isOwn).flatMap((a) => a.posts.map((post) => ({ ...post, username: a.username })));
    const engagement = (post: { likes: number | null; comments: number | null }) => (post.likes ?? 0) + (post.comments ?? 0);
    return {
      instagramConnected: ownUsername !== null,
      days,
      accounts: accounts.map((a) => ({
        id: a.id,
        username: a.username,
        name: a.name,
        pictureUrl: a.pictureUrl,
        isOwn: a.isOwn,
        checkedAt: a.checkedAt?.toISOString() ?? null,
        error: a.lastError,
        ...accountStats(
          a.posts.map((p) => ({ ...p, format: p.format as PostFormat })),
          a.snapshots,
          days,
        ),
      })),
      topPosts: [...theirs]
        .sort((a, b) => engagement(b) - engagement(a))
        .slice(0, TOP_POSTS)
        .map((p) => ({
          id: p.id,
          username: p.username,
          caption: p.caption,
          format: p.format as PostFormat,
          permalink: p.permalink,
          postedAt: p.postedAt.toISOString(),
          likes: p.likes,
          comments: p.comments,
          views: p.views,
        })),
      postingGrid: postingGrid(theirs.map((p) => p.postedAt)),
    };
  }

  // Meta is asked first, so a handle that cannot be read is never saved.
  async track(workspaceId: string, brandId: string, username: string): Promise<void> {
    const own = await this.instagram.ownUsername(workspaceId, brandId);
    if (own === username) throw new DomainError(ErrorCode.Conflict, 'That is your own account', 409);
    const others = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.trackedAccount.count({ where: { workspaceId, brandId, isOwn: false, username: { not: username } } }),
    );
    if (others >= MAX_TRACKED_ACCOUNTS) {
      throw new DomainError(ErrorCode.Conflict, `You can track up to ${MAX_TRACKED_ACCOUNTS} accounts`, 409);
    }
    const found = await this.instagram.lookup(workspaceId, brandId, username);
    const id = await this.upsert(workspaceId, brandId, username, false);
    await this.record(workspaceId, id, found);
    await this.trackOwn(workspaceId, brandId, own);
  }

  async refresh(workspaceId: string, brandId: string, id: string): Promise<void> {
    const account = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.trackedAccount.findFirst({ where: { id, workspaceId, brandId } }),
    );
    if (!account) throw notFound();
    if (account.checkedAt && Date.now() - account.checkedAt.getTime() < MIN_REFRESH_GAP_MS) return;
    await this.read(account);
  }

  async remove(workspaceId: string, brandId: string, id: string): Promise<void> {
    const { count } = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.trackedAccount.deleteMany({ where: { id, workspaceId, brandId, isOwn: false } }),
    );
    if (count === 0) throw notFound();
  }

  // A failure is kept on the row, so the page can say why numbers are old.
  async read(account: AccountRef): Promise<void> {
    try {
      const found = await this.instagram.lookup(account.workspaceId, account.brandId, account.username);
      await this.record(account.workspaceId, account.id, found);
    } catch (error) {
      const message = error instanceof DomainError ? error.message : 'Instagram could not be read';
      this.logger.warn(`Tracked account ${account.id} was not read (${message})`);
      await this.prisma.withTenant(account.workspaceId, (tx) =>
        tx.trackedAccount.updateMany({ where: { id: account.id }, data: { lastError: message, checkedAt: new Date() } }),
      );
    }
  }

  private async trackOwn(workspaceId: string, brandId: string, username: string | null): Promise<void> {
    if (!username) return;
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.trackedAccount.deleteMany({ where: { workspaceId, brandId, isOwn: true, username: { not: username } } }),
    );
    const id = await this.upsert(workspaceId, brandId, username, true);
    await this.read({ id, workspaceId, brandId, username });
  }

  private async upsert(workspaceId: string, brandId: string, username: string, isOwn: boolean): Promise<string> {
    const row = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.trackedAccount.upsert({
        where: { brandId_username: { brandId, username } },
        create: { workspaceId, brandId, username, isOwn },
        update: { isOwn },
        select: { id: true },
      }),
    );
    return row.id;
  }

  private async record(workspaceId: string, accountId: string, found: DiscoveredAccount): Promise<void> {
    const now = new Date();
    const day = new Date(now.toISOString().slice(0, 10));
    const reading = { followers: found.followers, mediaCount: found.mediaCount };
    await this.prisma.withTenant(workspaceId, async (tx) => {
      await tx.trackedAccount.update({
        where: { id: accountId },
        data: { name: found.name, pictureUrl: found.pictureUrl, checkedAt: now, lastError: null },
      });
      await tx.accountSnapshot.upsert({
        where: { accountId_day: { accountId, day } },
        create: { workspaceId, accountId, day, ...reading },
        update: reading,
      });
      // Replaced in two statements: one round trip per post would outlast the transaction.
      await tx.accountPost.deleteMany({ where: { accountId, externalId: { in: found.posts.map((p) => p.externalId) } } });
      await tx.accountPost.createMany({ data: found.posts.map((post) => ({ ...post, workspaceId, accountId })) });
    });
  }
}
