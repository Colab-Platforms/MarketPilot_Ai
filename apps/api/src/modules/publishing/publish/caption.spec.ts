import { composeCaption, instagramImageUrl } from './caption';

describe('composeCaption', () => {
  const base = { caption: ' Fresh stock in. ', hashtags: ['#sale', 'newin', '#', '  '], linkUrl: 'https://shop.example/new', platform: 'facebook' as const };

  it('joins caption, hashtags and, on Facebook, the link', () => {
    expect(composeCaption(base)).toBe('Fresh stock in.\n\n#sale #newin\n\nhttps://shop.example/new');
  });

  it('leaves the link out on Instagram, where it is not clickable', () => {
    expect(composeCaption({ ...base, platform: 'instagram' })).toBe('Fresh stock in.\n\n#sale #newin');
  });

  it('skips empty parts', () => {
    expect(composeCaption({ caption: '', hashtags: [], linkUrl: null, platform: 'instagram' })).toBe('');
  });
});

describe('instagramImageUrl', () => {
  it('asks Cloudinary for a JPEG, once', () => {
    const url = 'https://res.cloudinary.com/demo/image/upload/v1/folder/pic.png';
    const converted = instagramImageUrl(url);
    expect(converted).toBe('https://res.cloudinary.com/demo/image/upload/f_jpg/v1/folder/pic.png');
    expect(instagramImageUrl(converted)).toBe(converted);
  });

  it('leaves other hosts alone', () => {
    expect(instagramImageUrl('https://cdn.example/pic.png')).toBe('https://cdn.example/pic.png');
  });
});
