import { Injectable } from '@nestjs/common';
import { MetaPublishApi } from '../publish';
import { readInsight } from './insight-metric';
import type { PlatformInsights, PostCounts } from './insights.types';

interface PostCountsResponse {
  reactions?: { summary?: { total_count?: number } };
  comments?: { summary?: { total_count?: number } };
  shares?: { count?: number };
}

// Reach and views come from Page insights, which need the read_insights permission. The older
// post_impressions_unique is retired, so these use the media-view metrics that replaced it.
@Injectable()
export class FacebookInsights implements PlatformInsights {
  constructor(private readonly api: MetaPublishApi) {}

  async fetch(postId: string, token: string): Promise<PostCounts> {
    const post = await this.api.get<PostCountsResponse>(
      `/${postId}`,
      { fields: 'reactions.summary(true).limit(0),comments.summary(true).limit(0),shares' },
      token,
    );
    const reach = await readInsight(this.api, postId, 'post_total_media_view_unique', token);
    const views = await readInsight(this.api, postId, 'post_media_view', token);
    return {
      likes: post.reactions?.summary?.total_count ?? null,
      comments: post.comments?.summary?.total_count ?? null,
      // Meta omits the shares field when there are none.
      shares: post.shares?.count ?? 0,
      saves: null,
      reach,
      views,
    };
  }
}
