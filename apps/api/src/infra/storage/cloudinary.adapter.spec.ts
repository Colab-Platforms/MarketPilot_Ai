import { CloudinaryAdapter, parseCloudinaryUrl, signParams } from './cloudinary.adapter';

const URL_ENV = 'cloudinary://123456:s3cr3t@demo-cloud';
const folder = 'marketpilot_products/w1';

describe('Cloudinary signing', () => {
  it('matches the worked example in the Cloudinary docs', () => {
    expect(signParams({ timestamp: '1315060510' }, 'abcd')).toBe('a21ad0f63beb4de2e5575204b79ab90bffb02c10');
  });

  it('sorts params by name before signing', () => {
    expect(signParams({ timestamp: '1', folder: 'a' }, 'x')).toBe(signParams({ folder: 'a', timestamp: '1' }, 'x'));
  });

  it('reads key, secret and cloud name from CLOUDINARY_URL', () => {
    expect(parseCloudinaryUrl(URL_ENV)).toEqual({ apiKey: '123456', apiSecret: 's3cr3t', cloudName: 'demo-cloud' });
  });
});

describe('CloudinaryAdapter', () => {
  const adapter = new CloudinaryAdapter(URL_ENV, () => 1_700_000_000_000);

  it('issues a ticket that signs every field except api_key and never exposes the secret', () => {
    const ticket = adapter.createUploadTicket(folder);
    expect(ticket.uploadUrl).toBe('https://api.cloudinary.com/v1_1/demo-cloud/image/upload');
    const { api_key, signature, ...signed } = ticket.fields;
    expect(api_key).toBe('123456');
    expect(signed).toEqual({ allowed_formats: 'jpg,jpeg,png,webp', folder, timestamp: '1700000000' });
    expect(signature).toBe(signParams(signed, 's3cr3t'));
    expect(JSON.stringify(ticket)).not.toContain('s3cr3t');
  });

  it('issues a video ticket for the video endpoint with video formats', () => {
    const ticket = adapter.createUploadTicket(folder, 'video');
    expect(ticket.uploadUrl).toBe('https://api.cloudinary.com/v1_1/demo-cloud/video/upload');
    const { api_key, signature, ...signed } = ticket.fields;
    expect(api_key).toBe('123456');
    expect(signed).toEqual({ allowed_formats: 'mp4,mov,webm', folder, timestamp: '1700000000' });
    expect(signature).toBe(signParams(signed, 's3cr3t'));
  });

  it('owns a video URL only when asked about videos', () => {
    const video = `https://res.cloudinary.com/demo-cloud/video/upload/v1700000000/${folder}/clip.mp4`;
    expect(adapter.ownsUrl(video, folder, 'video')).toBe(true);
    expect(adapter.ownsUrl(video, folder)).toBe(false);
    expect(adapter.ownsUrl(`https://res.cloudinary.com/demo-cloud/image/upload/v1/${folder}/a.jpg`, folder, 'video')).toBe(false);
  });

  it.each([
    [`https://res.cloudinary.com/demo-cloud/image/upload/v1700000000/${folder}/abc.jpg`, true],
    [`https://res.cloudinary.com/demo-cloud/image/upload/${folder}/abc.webp`, true],
    [`https://res.cloudinary.com/demo-cloud/image/upload/v1/marketpilot_products/w2/abc.jpg`, false],
    [`https://res.cloudinary.com/other-cloud/image/upload/v1/${folder}/abc.jpg`, false],
    [`http://res.cloudinary.com/demo-cloud/image/upload/v1/${folder}/abc.jpg`, false],
    [`https://example.com/demo-cloud/image/upload/v1/${folder}/abc.jpg`, false],
    ['not a url', false],
  ])('ownsUrl(%s) is %s', (url, expected) => {
    expect(adapter.ownsUrl(url, folder)).toBe(expected);
  });
});

describe('CloudinaryAdapter.uploadImage', () => {
  const adapter = new CloudinaryAdapter(URL_ENV, () => 1_700_000_000_000);
  const generated = 'marketpilot_generated/w1';
  afterEach(() => jest.restoreAllMocks());

  it('uploads signed bytes into the folder and returns the delivery URL and size', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ secure_url: `https://res.cloudinary.com/demo-cloud/image/upload/v1/${generated}/x.png`, width: 896, height: 1152 })),
    );
    const stored = await adapter.uploadImage(Buffer.from('png-bytes'), 'image/png', generated);

    expect(stored).toEqual({ url: `https://res.cloudinary.com/demo-cloud/image/upload/v1/${generated}/x.png`, width: 896, height: 1152 });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe('https://api.cloudinary.com/v1_1/demo-cloud/image/upload');
    const form = init?.body as FormData;
    expect(form.get('folder')).toBe(generated);
    expect(form.get('timestamp')).toBe('1700000000');
    expect(form.get('signature')).toBe(signParams({ folder: generated, timestamp: '1700000000' }, 's3cr3t'));
    expect(form.get('file')).toBeInstanceOf(Blob);
    expect(adapter.ownsUrl(stored.url, generated)).toBe(true);
  });

  it('fails loudly when storage rejects the upload', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{}', { status: 401 }));
    await expect(adapter.uploadImage(Buffer.from('x'), 'image/png', generated)).rejects.toThrow('status 401');
  });
});

describe('CloudinaryAdapter.downloadImage', () => {
  const adapter = new CloudinaryAdapter(URL_ENV, () => 1_700_000_000_000);
  const owned = `https://res.cloudinary.com/demo-cloud/image/upload/v1700000000/${folder}/abc.jpg`;
  const jpegBytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0x10, 1, 2, 3]);
  const MAX = 10 * 1024 * 1024;
  afterEach(() => jest.restoreAllMocks());

  const reply = (body: string | Uint8Array, init?: ResponseInit) =>
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response(body, init));

  it('returns the bytes with the media type read from them, and refuses redirects', async () => {
    const fetchMock = reply(jpegBytes);
    await expect(adapter.downloadImage(owned, folder, MAX)).resolves.toEqual({ bytes: jpegBytes, mediaType: 'image/jpeg' });
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(owned);
    expect(init).toMatchObject({ redirect: 'error' });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it('refuses a URL outside the folder without fetching anything', async () => {
    const fetchMock = jest.spyOn(global, 'fetch');
    const other = `https://res.cloudinary.com/demo-cloud/image/upload/v1/marketpilot_library/w2/abc.jpg`;
    await expect(adapter.downloadImage(other, folder, MAX)).rejects.toMatchObject({ reason: 'not_owned' });
    await expect(adapter.downloadImage('https://example.com/a.jpg', folder, MAX)).rejects.toMatchObject({ reason: 'not_owned' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a picture whose declared size is over the limit before reading it', async () => {
    reply(jpegBytes, { headers: { 'content-length': String(MAX + 1) } });
    await expect(adapter.downloadImage(owned, folder, MAX)).rejects.toMatchObject({ reason: 'too_large' });
  });

  it('refuses a picture whose actual size is over the limit even when no length was declared', async () => {
    reply(Buffer.concat([Buffer.from([0xff, 0xd8, 0xff]), Buffer.alloc(64)]));
    await expect(adapter.downloadImage(owned, folder, 32)).rejects.toMatchObject({ reason: 'too_large' });
  });

  it('refuses bytes that are not a supported picture, whatever the URL says', async () => {
    reply(Buffer.from('GIF89a-not-allowed'));
    await expect(adapter.downloadImage(owned, folder, MAX)).rejects.toMatchObject({
      reason: 'unsupported_format',
    });
  });

  it('reports a provider error status without the body', async () => {
    reply('secret-body', { status: 404 });
    await expect(adapter.downloadImage(owned, folder, MAX)).rejects.toMatchObject({ reason: 'rejected', status: 404 });
  });

  it('reports an unreachable provider as unreachable', async () => {
    jest.spyOn(global, 'fetch').mockRejectedValue(new TypeError('fetch failed'));
    await expect(adapter.downloadImage(owned, folder, MAX)).rejects.toMatchObject({ reason: 'unreachable' });
  });
});
