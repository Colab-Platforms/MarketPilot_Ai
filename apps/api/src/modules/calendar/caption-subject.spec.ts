import { previewUrl } from './caption-subject';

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
