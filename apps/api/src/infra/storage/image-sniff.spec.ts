import { sniffImageMediaType } from './image-sniff';

const jpeg = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10]);
const png = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0x0d]);
const webp = Buffer.concat([Buffer.from('RIFF'), Buffer.from([0x24, 0, 0, 0]), Buffer.from('WEBPVP8 ')]);

describe('sniffImageMediaType', () => {
  it('recognises JPEG, PNG and WebP from their leading bytes', () => {
    expect(sniffImageMediaType(jpeg)).toBe('image/jpeg');
    expect(sniffImageMediaType(png)).toBe('image/png');
    expect(sniffImageMediaType(webp)).toBe('image/webp');
  });

  it('rejects an SVG, a GIF or plain text, whatever their file name says', () => {
    expect(sniffImageMediaType(Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toBeNull();
    expect(sniffImageMediaType(Buffer.from('GIF89a'))).toBeNull();
    expect(sniffImageMediaType(Buffer.from('hello world, not an image'))).toBeNull();
  });

  it('rejects a RIFF file that is not WebP', () => {
    expect(sniffImageMediaType(Buffer.from('RIFF0000WAVEfmt '))).toBeNull();
  });

  it('rejects empty and truncated input', () => {
    expect(sniffImageMediaType(Buffer.alloc(0))).toBeNull();
    expect(sniffImageMediaType(Buffer.from([0xff, 0xd8]))).toBeNull();
    expect(sniffImageMediaType(png.subarray(0, 4))).toBeNull();
  });
});
