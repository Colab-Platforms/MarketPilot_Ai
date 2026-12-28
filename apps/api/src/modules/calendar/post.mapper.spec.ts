import { postSchema } from '@marketpilot/contracts';
import { toPost, toPostMedia, type PostRow } from './post.mapper';

const ID = '22222222-2222-4222-8222-222222222222';
const URL = 'https://cdn.example.com/a.png';

describe('toPostMedia', () => {
  it('marks a generated image as editable, because it has a studio output', () => {
    expect(toPostMedia({ id: ID, kind: 'image', url: URL, studioOutputId: '33333333-3333-4333-8333-333333333333' })).toEqual({
      assetId: ID,
      kind: 'image',
      url: URL,
      editable: true,
    });
  });

  it('never marks an uploaded picture editable', () => {
    expect(toPostMedia({ id: ID, kind: 'image', url: URL, studioOutputId: null }).editable).toBe(false);
  });

  it('never marks a video editable, even with a studio output', () => {
    expect(toPostMedia({ id: ID, kind: 'video', url: URL, studioOutputId: '33333333-3333-4333-8333-333333333333' }).editable).toBe(false);
  });
});

describe('post response for the calendar', () => {
  // The same path the calendar list takes: a post row from postInclude, mapped by toPost, then parsed by the shared schema.
  const row = (studioOutputId: string | null, kind: 'image' | 'video' = 'image') =>
    ({
      id: '66666666-6666-4666-8666-666666666666',
      version: 1,
      format: 'image',
      title: 'Launch',
      caption: 'Built for the run.',
      hashtags: [],
      linkUrl: null,
      firstComment: null,
      scheduledAt: null,
      timeZone: 'Asia/Kolkata',
      approval: 'pending',
      rejectionNote: null,
      source: 'manual',
      status: 'draft',
      deletedAt: null,
      media: [{ assetId: ID, position: 0, asset: { kind, url: URL, studioOutputId } }],
      targets: [],
    }) as unknown as PostRow;

  it('returns editable true for a picture with a studio output, and the shared schema keeps it', () => {
    const post = toPost(row('33333333-3333-4333-8333-333333333333'));
    expect(post.media[0]?.editable).toBe(true);
    expect(postSchema.parse(post).media[0]?.editable).toBe(true);
  });

  it('returns editable false for an uploaded picture', () => {
    const post = toPost(row(null));
    expect(postSchema.parse(post).media[0]?.editable).toBe(false);
  });
});
