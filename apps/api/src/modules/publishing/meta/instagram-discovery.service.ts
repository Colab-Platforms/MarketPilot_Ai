import { Injectable } from '@nestjs/common';
import { z } from 'zod';
import { ErrorCode, type PostFormat } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { MetaApiError, MetaPublishApi } from '../publish/meta-publish.api';
import { TokenCipher } from './token-cipher';

const MEDIA_LIMIT = 50;
const ACCOUNT_FIELDS = 'username,name,followers_count,media_count,profile_picture_url';
const MEDIA_FIELDS = 'id,caption,comments_count,like_count,media_type,permalink,timestamp';
// Newer fields. If the Graph version refuses them the read is repeated without them.
const EXTRA_MEDIA_FIELDS = 'view_count,media_product_type';

const INVALID_FIELD_CODE = 100;
const NOT_FOUND_CODE = 110;
const isPermissionCode = (code: number) => code === 10 || (code >= 200 && code < 300);

export interface DiscoveredPost {
  externalId: string;
  caption: string | null;
  format: PostFormat;
  permalink: string;
  postedAt: Date;
  likes: number | null;
  comments: number | null;
  views: number | null;
}

export interface DiscoveredAccount {
  username: string;
  name: string | null;
  pictureUrl: string | null;
  followers: number;
  mediaCount: number;
  posts: DiscoveredPost[];
}

const mediaSchema = z.object({
  id: z.string(),
  caption: z.string().optional(),
  comments_count: z.number().optional(),
  like_count: z.number().optional(),
  view_count: z.number().optional(),
  media_type: z.string().optional(),
  media_product_type: z.string().optional(),
  permalink: z.string().url(),
  timestamp: z.coerce.date(),
});

const answerSchema = z.object({
  business_discovery: z.object({
    username: z.string(),
    name: z.string().optional(),
    profile_picture_url: z.string().optional(),
    followers_count: z.number().default(0),
    media_count: z.number().default(0),
    media: z.object({ data: z.array(mediaSchema) }).optional(),
  }),
});

export function formatOf(media: { media_type?: string; media_product_type?: string }): PostFormat {
  if (media.media_product_type === 'REELS' || media.media_type === 'VIDEO') return 'reel';
  return media.media_type === 'CAROUSEL_ALBUM' ? 'carousel' : 'image';
}

// Reads the public numbers of another business or creator account through the brand's own
// connected Instagram account (Meta's Business Discovery).
@Injectable()
export class InstagramDiscoveryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly api: MetaPublishApi,
    private readonly cipher: TokenCipher,
  ) {}

  async ownUsername(workspaceId: string, brandId: string): Promise<string | null> {
    return (await this.connection(workspaceId, brandId))?.username?.toLowerCase() ?? null;
  }

  // `username` must already be a validated handle: it is placed inside the fields expression.
  async lookup(workspaceId: string, brandId: string, username: string): Promise<DiscoveredAccount> {
    const connection = await this.connection(workspaceId, brandId);
    if (!connection) throw new DomainError(ErrorCode.Conflict, 'Connect your Instagram account first', 409);
    const token = this.cipher.decrypt(connection.encryptedToken);
    const read = (mediaFields: string) =>
      this.api.get<unknown>(
        `/${connection.externalId}`,
        { fields: `business_discovery.username(${username}){${ACCOUNT_FIELDS},media.limit(${MEDIA_LIMIT}){${mediaFields}}}` },
        token,
      );
    try {
      const body = await read(`${MEDIA_FIELDS},${EXTRA_MEDIA_FIELDS}`).catch((error: unknown) => {
        if (error instanceof MetaApiError && error.code === INVALID_FIELD_CODE) return read(MEDIA_FIELDS);
        throw error;
      });
      return this.toAccount(answerSchema.parse(body).business_discovery);
    } catch (error) {
      throw this.explain(error, username);
    }
  }

  private connection(workspaceId: string, brandId: string) {
    return this.prisma.withTenant(workspaceId, (tx) =>
      tx.socialConnection.findFirst({
        where: { workspaceId, brandId, platform: 'instagram', status: 'connected' },
        orderBy: { createdAt: 'asc' },
        select: { externalId: true, username: true, encryptedToken: true },
      }),
    );
  }

  private toAccount(found: z.infer<typeof answerSchema>['business_discovery']): DiscoveredAccount {
    return {
      username: found.username.toLowerCase(),
      name: found.name ?? null,
      pictureUrl: found.profile_picture_url ?? null,
      followers: found.followers_count,
      mediaCount: found.media_count,
      posts: (found.media?.data ?? []).map((media) => ({
        externalId: media.id,
        caption: media.caption ?? null,
        format: formatOf(media),
        permalink: media.permalink,
        postedAt: media.timestamp,
        likes: media.like_count ?? null,
        comments: media.comments_count ?? null,
        views: media.view_count ?? null,
      })),
    };
  }

  private explain(error: unknown, username: string): unknown {
    if (!(error instanceof MetaApiError)) return error;
    if (error.code === NOT_FOUND_CODE) {
      return new DomainError(ErrorCode.NotFound, `@${username} is not a public business or creator account`, 404);
    }
    if (error.failure === 'auth') {
      return new DomainError(ErrorCode.Conflict, 'Reconnect your Instagram account to keep tracking', 409);
    }
    if (error.code !== null && isPermissionCode(error.code)) {
      return new DomainError(ErrorCode.Conflict, 'Meta has not allowed this app to read other accounts yet', 409);
    }
    return new DomainError(ErrorCode.Internal, `Instagram could not be read (${error.message})`, 502);
  }
}
