import { FacebookPublisher } from './facebook.publisher';
import type { MetaPublishApi } from './meta-publish.api';
import type { PublishJob } from './publish.types';

const job = (overrides: Partial<PublishJob>): PublishJob => ({
  format: 'image',
  media: [{ kind: 'image', url: 'https://cdn.example/a.jpg' }],
  caption: 'Hello',
  firstComment: null,
  accountId: 'page1',
  token: 'tok',
  containerId: null,
  ...overrides,
});

function setup() {
  const calls: { path: string; params: Record<string, string> }[] = [];
  let next = 0;
  const api = {
    post: jest.fn(async (path: string, params: Record<string, string>) => {
      calls.push({ path, params });
      return { id: `id${(next += 1)}`, post_id: path.endsWith('/photos') && params.published !== 'false' ? 'page1_77' : undefined };
    }),
    get: jest.fn(async () => ({ permalink_url: '/page1/posts/77' })),
  };
  return { calls, publisher: new FacebookPublisher(api as unknown as MetaPublishApi) };
}

describe('FacebookPublisher', () => {
  it('posts one picture to the Page photos and returns its post id and full link', async () => {
    const { publisher, calls } = setup();
    expect(await publisher.publish(job({}))).toEqual({
      state: 'published',
      platformPostId: 'page1_77',
      permalink: 'https://www.facebook.com/page1/posts/77',
    });
    expect(calls[0]).toEqual({ path: '/page1/photos', params: { url: 'https://cdn.example/a.jpg', caption: 'Hello' } });
  });

  it('uploads each carousel picture unpublished, then attaches them to one feed post', async () => {
    const { publisher, calls } = setup();
    const media = [1, 2].map((n) => ({ kind: 'image' as const, url: `https://cdn.example/${n}.jpg` }));
    await publisher.publish(job({ format: 'carousel', media }));
    expect(calls[0]?.params.published).toBe('false');
    expect(calls[2]?.path).toBe('/page1/feed');
    expect(calls[2]?.params).toMatchObject({
      message: 'Hello',
      'attached_media[0]': JSON.stringify({ media_fbid: 'id1' }),
      'attached_media[1]': JSON.stringify({ media_fbid: 'id2' }),
    });
  });

  it('sends a reel as a video by URL', async () => {
    const { publisher, calls } = setup();
    await publisher.publish(job({ format: 'reel', media: [{ kind: 'video', url: 'https://cdn.example/r.mp4' }] }));
    expect(calls[0]).toEqual({ path: '/page1/videos', params: { file_url: 'https://cdn.example/r.mp4', description: 'Hello' } });
  });
});
