import { Injectable, Logger } from '@nestjs/common';
import { MetaApiError, MetaPublishApi } from './meta-publish.api';
import type { PlatformPublisher, PublishJob, PublishOutcome } from './publish.types';

interface Created {
  id: string;
  post_id?: string;
}

const FACEBOOK_ORIGIN = 'https://www.facebook.com';

@Injectable()
export class FacebookPublisher implements PlatformPublisher {
  private readonly logger = new Logger(FacebookPublisher.name);

  constructor(private readonly api: MetaPublishApi) {}

  async publish(job: PublishJob): Promise<PublishOutcome> {
    const postId = await this.create(job);
    await this.comment(postId, job);
    return { state: 'published', platformPostId: postId, permalink: await this.permalink(postId, job.token) };
  }

  private async create(job: PublishJob): Promise<string> {
    const [first] = job.media;
    if (!first) throw new MetaApiError('This post has no media', 'rejected');
    const page = `/${job.accountId}`;
    if (job.format === 'reel') {
      // Plain video upload by URL. Facebook's dedicated Reels endpoint is a later step.
      const video = await this.api.post<Created>(`${page}/videos`, { file_url: first.url, description: job.caption }, job.token);
      return video.id;
    }
    if (job.format === 'image') {
      const photo = await this.api.post<Created>(`${page}/photos`, { url: first.url, caption: job.caption }, job.token);
      return photo.post_id ?? photo.id;
    }
    // Several pictures: upload each unpublished, then attach them all to one feed post.
    const params: Record<string, string> = { message: job.caption };
    for (const [index, item] of job.media.entries()) {
      const photo = await this.api.post<Created>(`${page}/photos`, { url: item.url, published: 'false' }, job.token);
      params[`attached_media[${index}]`] = JSON.stringify({ media_fbid: photo.id });
    }
    return (await this.api.post<Created>(`${page}/feed`, params, job.token)).id;
  }

  private async comment(postId: string, job: PublishJob): Promise<void> {
    if (!job.firstComment) return;
    try {
      await this.api.post(`/${postId}/comments`, { message: job.firstComment }, job.token);
    } catch (error) {
      this.logger.warn(`First comment on ${postId} failed (${error instanceof Error ? error.message : 'unknown'})`);
    }
  }

  private async permalink(postId: string, token: string): Promise<string | null> {
    try {
      const found = await this.api.get<{ permalink_url?: string }>(`/${postId}`, { fields: 'permalink_url' }, token);
      const link = found.permalink_url;
      if (!link) return null;
      return link.startsWith('/') ? `${FACEBOOK_ORIGIN}${link}` : link;
    } catch {
      return null;
    }
  }
}
