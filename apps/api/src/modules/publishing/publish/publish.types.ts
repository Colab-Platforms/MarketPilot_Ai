export interface PublishMedia {
  kind: 'image' | 'video';
  url: string;
}

export interface PublishJob {
  format: 'image' | 'carousel' | 'reel';
  media: PublishMedia[];
  caption: string;
  firstComment: string | null;
  // The Page (Facebook) or Instagram business account that receives the post.
  accountId: string;
  token: string;
  // Instagram container left by an earlier attempt, so a retry resumes and never recreates it.
  containerId: string | null;
}

export interface PublishHooks {
  // Called as soon as a container exists, before anything that can fail, so a crash cannot orphan it.
  containerCreated: (containerId: string) => Promise<void>;
}

export type PublishOutcome =
  | { state: 'published'; platformPostId: string; permalink: string | null }
  | { state: 'pending'; containerId: string; retryInMs: number };

export interface PlatformPublisher {
  publish(job: PublishJob, hooks: PublishHooks): Promise<PublishOutcome>;
}
