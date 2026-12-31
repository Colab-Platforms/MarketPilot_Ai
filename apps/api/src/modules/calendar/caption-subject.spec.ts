import type { TenantTx } from '@/infra/prisma';
import { captionSubject, previewUrl } from './caption-subject';

describe('previewUrl', () => {
  it('asks Cloudinary for a small JPEG', () => {
    expect(previewUrl('https://res.cloudinary.com/d/image/upload/v1/a.png', 'image')).toBe(
      'https://res.cloudinary.com/d/image/upload/f_jpg,w_1024,c_limit/v1/a.png',
    );
  });

  it('shows a video by its first frame', () => {
    expect(previewUrl('https://res.cloudinary.com/d/video/upload/v1/a.mp4', 'video')).toBe(
      'https://res.cloudinary.com/d/video/upload/so_0,f_jpg,w_1024,c_limit/v1/a.jpg',
    );
  });

  it('skips what a model could not fetch or read', () => {
    expect(previewUrl('http://localhost/a.png', 'image')).toBeNull();
    expect(previewUrl('https://example.com/a.mp4', 'video')).toBeNull();
  });
});

describe('captionSubject', () => {
  it('describes every slide of a carousel with its own words, in post order', async () => {
    const generation = {
      productId: null,
      productName: null,
      input: { brief: 'Read the label', headline: 'Read the label first', slides: 2 },
      concepts: [
        { url: 'https://x.test/1.png', headline: 'Read the label first', body: 'Four checks' },
        { url: 'https://x.test/2.png', headline: 'Protein per serving', body: 'See the grams' },
      ],
    };
    const asset = (n: number) => ({ id: `a${n}`, kind: 'image', url: `https://x.test/${n}.png`, name: null, studioOutputId: `o${n}`, reelRenderId: null });
    const tx = {
      asset: { findMany: async () => [asset(2), asset(1)] },
      studioOutput: { findMany: async () => [1, 2].map((n) => ({ id: `o${n}`, recipeId: null, generation })) },
      reelRender: { findMany: async () => [] },
    } as unknown as TenantTx;

    const { format, media } = await captionSubject(tx, 'b1', ['a1', 'a2']);

    expect(format).toBe('carousel');
    expect(media[0]).toContain('text on it: Read the label first; smaller text: Four checks');
    expect(media[1]).toContain('text on it: Protein per serving; smaller text: See the grams');
  });
});
