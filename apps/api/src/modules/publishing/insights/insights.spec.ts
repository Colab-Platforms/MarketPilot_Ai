import { MetaApiError, type MetaPublishApi } from '../publish';
import { FacebookInsights } from './facebook.insights';
import { InstagramInsights } from './instagram.insights';

type Reply = unknown | MetaApiError;

function fakeApi(replies: Record<string, Reply>): MetaPublishApi {
  const get = jest.fn(async (path: string, params: Record<string, string>) => {
    const key = params.metric ? `${path}?${params.metric}` : path;
    const reply = replies[key];
    if (reply instanceof MetaApiError) throw reply;
    if (reply === undefined) throw new MetaApiError('unsupported metric', 'rejected', 100);
    return reply;
  });
  return { get } as unknown as MetaPublishApi;
}

const value = (n: number) => ({ data: [{ values: [{ value: n }] }] });

describe('InstagramInsights', () => {
  it('combines counts and insight metrics', async () => {
    const api = fakeApi({
      '/m1': { like_count: 5, comments_count: 2 },
      '/m1/insights?reach': value(120),
      '/m1/insights?saved': value(3),
      '/m1/insights?shares': value(1),
      '/m1/insights?views': { data: [{ total_value: { value: 200 } }] },
    });
    await expect(new InstagramInsights(api).fetch('m1', 't')).resolves.toEqual({
      likes: 5, comments: 2, shares: 1, saves: 3, reach: 120, views: 200,
    });
  });

  it('keeps the other numbers when Meta rejects one metric', async () => {
    const api = fakeApi({ '/m1': { like_count: 1, comments_count: 0 }, '/m1/insights?reach': value(9) });
    const result = await new InstagramInsights(api).fetch('m1', 't');
    expect(result).toMatchObject({ likes: 1, reach: 9, saves: null, views: null });
  });

  it('surfaces an expired token instead of hiding it', async () => {
    const api = fakeApi({ '/m1': { like_count: 1 }, '/m1/insights?reach': new MetaApiError('expired', 'auth', 190) });
    await expect(new InstagramInsights(api).fetch('m1', 't')).rejects.toMatchObject({ failure: 'auth' });
  });
});

describe('FacebookInsights', () => {
  const fields = 'reactions.summary(true).limit(0),comments.summary(true).limit(0),shares';

  it('reads reactions, comments, shares and views', async () => {
    const api = fakeApi({
      '/p1': { reactions: { summary: { total_count: 7 } }, comments: { summary: { total_count: 2 } }, shares: { count: 4 } },
      '/p1/insights?post_total_media_view_unique': value(300),
      '/p1/insights?post_media_view': value(450),
    });
    await expect(new FacebookInsights(api).fetch('p1', 't')).resolves.toEqual({
      likes: 7, comments: 2, shares: 4, saves: null, reach: 300, views: 450,
    });
    expect((api.get as jest.Mock).mock.calls[0][1]).toEqual({ fields });
  });

  it('treats a missing shares field as zero and unavailable reach as null', async () => {
    const api = fakeApi({ '/p1': { reactions: { summary: { total_count: 0 } }, comments: { summary: { total_count: 0 } } } });
    await expect(new FacebookInsights(api).fetch('p1', 't')).resolves.toMatchObject({ shares: 0, reach: null, views: null });
  });
});
