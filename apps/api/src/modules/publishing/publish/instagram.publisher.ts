import { Injectable, Logger } from '@nestjs/common';
import { instagramImageUrl } from './caption';
import { MetaApiError, MetaPublishApi } from './meta-publish.api';
import type { PlatformPublisher, PublishHooks, PublishJob, PublishOutcome } from './publish.types';

const RECHECK_MS = 30_000;

interface Created {
  id: string;
}

// Instagram publishes in two steps (docs/CALENDAR.md section 4): make a container, then publish
// it once Meta has finished processing. Videos take a while, so this can answer "not ready yet".
@Injectable()
export class InstagramPublisher implements PlatformPublisher {
  private readonly logger = new Logger(InstagramPublisher.name);

  constructor(private readonly api: MetaPublishApi) {}

  async publish(job: PublishJob, hooks: PublishHooks): Promise<PublishOutcome> {
    let containerId = job.containerId;
    if (!containerId) {
      containerId = await this.createContainer(job);
      await hooks.containerCreated(containerId);
    }
    const { status_code: status } = await this.api.get<{ status_code?: string }>(`/${containerId}`, { fields: 'status_code' }, job.token);
    if (status === 'ERROR' || status === 'EXPIRED') {
      throw new MetaApiError('Instagram could not process this media. Check the file and try again.', 'rejected');
    }
    if (status !== 'FINISHED' && status !== 'PUBLISHED') return { state: 'pending', containerId, retryInMs: RECHECK_MS };

    const published = await this.api.post<Created>(`/${job.accountId}/media_publish`, { creation_id: containerId }, job.token);
    await this.comment(published.id, job);
    return { state: 'published', platformPostId: published.id, permalink: await this.permalink(published.id, job.token) };
  }

  private async createContainer(job: PublishJob): Promise<string> {
    const base = `/${job.accountId}/media`;
    const [first] = job.media;
    if (!first) throw new MetaApiError('This post has no media', 'rejected');
    if (job.format === 'reel') {
      const reel = await this.api.post<Created>(
        base,
        { media_type: 'REELS', video_url: first.url, caption: job.caption, share_to_feed: 'true' },
        job.token,
      );
      return reel.id;
    }
    if (job.format === 'image') {
      const image = await this.api.post<Created>(base, { image_url: instagramImageUrl(first.url), caption: job.caption }, job.token);
      return image.id;
    }
    const children: string[] = [];
    for (const item of job.media) {
      const child = await this.api.post<Created>(base, { image_url: instagramImageUrl(item.url), is_carousel_item: 'true' }, job.token);
      children.push(child.id);
    }
    const carousel = await this.api.post<Created>(
      base,
      { media_type: 'CAROUSEL', children: children.join(','), caption: job.caption },
      job.token,
    );
    return carousel.id;
  }

  // The post is already public, so a failure here must not turn into a failed publish.
  private async comment(mediaId: string, job: PublishJob): Promise<void> {
    if (!job.firstComment) return;
    try {
      await this.api.post(`/${mediaId}/comments`, { message: job.firstComment }, job.token);
    } catch (error) {
      this.logger.warn(`First comment on ${mediaId} failed (${error instanceof Error ? error.message : 'unknown'})`);
    }
  }

  private async permalink(mediaId: string, token: string): Promise<string | null> {
    try {
      const found = await this.api.get<{ permalink?: string }>(`/${mediaId}`, { fields: 'permalink' }, token);
      return found.permalink ?? null;
    } catch {
      return null;
    }
  }
}
