import { InstagramPublisher } from './instagram.publisher';
import { MetaApiError, type MetaPublishApi } from './meta-publish.api';
import type { PublishJob } from './publish.types';

const job = (overrides: Partial<PublishJob> = {}): PublishJob => ({
  format: 'image',
  media: [{ kind: 'image', url: 'https://cdn.example/a.jpg' }],
  caption: 'Hello',
  firstComment: null,
  accountId: 'ig1',
  token: 'tok',
  containerId: null,
  ...overrides,
});

function setup(statusCode = 'FINISHED') {
  const calls: { path: string; params: Record<string, string> }[] = [];
  let next = 0;
  const api = {
    post: jest.fn(async (path: string, params: Record<string, string>) => {
      calls.push({ path, params });
      return { id: path.endsWith('media_publish') ? 'media-1' : `c${(next += 1)}` };
    }),
    get: jest.fn(async (path: string) => (path.endsWith('/c1') || path.includes('/c') ? { status_code: statusCode } : { permalink: 'https://instagram.com/p/x' })),
  };
  const hooks = { containerCreated: jest.fn(async () => undefined) };
  return { calls, api, hooks, publisher: new InstagramPublisher(api as unknown as MetaPublishApi) };
}

describe('InstagramPublisher', () => {
  it('saves the container before publishing it, then returns the post', async () => {
    const { publisher, hooks, calls } = setup();
    const outcome = await publisher.publish(job(), hooks);
    expect(hooks.containerCreated).toHaveBeenCalledWith('c1');
    expect(calls.map((call) => call.path)).toEqual(['/ig1/media', '/ig1/media_publish']);
    expect(calls[1]?.params).toEqual({ creation_id: 'c1' });
    expect(outcome).toEqual({ state: 'published', platformPostId: 'media-1', permalink: 'https://instagram.com/p/x' });
  });

  it('answers "not ready" for a reel Meta is still processing, without publishing', async () => {
    const { publisher, calls } = setup('IN_PROGRESS');
    const outcome = await publisher.publish(job({ format: 'reel', media: [{ kind: 'video', url: 'https://cdn.example/r.mp4' }] }), { containerCreated: async () => undefined });
    expect(calls).toHaveLength(1);
    expect(calls[0]?.params).toMatchObject({ media_type: 'REELS', video_url: 'https://cdn.example/r.mp4' });
    expect(outcome).toMatchObject({ state: 'pending', containerId: 'c1' });
  });

  it('resumes from a saved container instead of creating another', async () => {
    const { publisher, calls, hooks } = setup();
    await publisher.publish(job({ containerId: 'c1' }), hooks);
    expect(hooks.containerCreated).not.toHaveBeenCalled();
    expect(calls.map((call) => call.path)).toEqual(['/ig1/media_publish']);
  });

  it('builds a carousel from one container per picture', async () => {
    const { publisher, calls } = setup();
    const media = [1, 2].map((n) => ({ kind: 'image' as const, url: `https://cdn.example/${n}.jpg` }));
    await publisher.publish(job({ format: 'carousel', media }), { containerCreated: async () => undefined });
    expect(calls[0]?.params).toMatchObject({ is_carousel_item: 'true' });
    expect(calls[2]?.params).toEqual({ media_type: 'CAROUSEL', children: 'c1,c2', caption: 'Hello' });
  });

  it('refuses media Meta could not process', async () => {
    const { publisher, hooks } = setup('ERROR');
    await expect(publisher.publish(job(), hooks)).rejects.toMatchObject({ failure: 'rejected' });
  });

  it('still reports success when the first comment fails', async () => {
    const { publisher, api, hooks } = setup();
    const post = api.post.getMockImplementation();
    api.post.mockImplementation(async (path: string, params: Record<string, string>) => {
      if (path.endsWith('/comments')) throw new MetaApiError('nope', 'rejected');
      return post!(path, params);
    });
    const outcome = await publisher.publish(job({ firstComment: 'Link in bio' }), hooks);
    expect(outcome.state).toBe('published');
  });
});
