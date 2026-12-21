import { Injectable } from '@nestjs/common';
import { MetaPublishApi } from '../publish';
import { readInsight } from './insight-metric';
import type { PlatformInsights, PostCounts } from './insights.types';

interface MediaCounts {
  like_count?: number;
  comments_count?: number;
}

@Injectable()
export class InstagramInsights implements PlatformInsights {
  constructor(private readonly api: MetaPublishApi) {}

  async fetch(mediaId: string, token: string): Promise<PostCounts> {
    const counts = await this.api.get<MediaCounts>(`/${mediaId}`, { fields: 'like_count,comments_count' }, token);
    const [reach, saves, shares, views] = [
      await readInsight(this.api, mediaId, 'reach', token),
      await readInsight(this.api, mediaId, 'saved', token),
      await readInsight(this.api, mediaId, 'shares', token),
      await readInsight(this.api, mediaId, 'views', token),
    ];
    return { likes: counts.like_count ?? null, comments: counts.comments_count ?? null, shares, saves, reach, views };
  }
}
