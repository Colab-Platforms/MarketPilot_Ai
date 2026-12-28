import { CanvaExportDownloadError, downloadExportedPng, parseAllowedExportHosts } from './canva-export-download';

const HOST = 'exports.canva.example';
const URL_OK = `https://${HOST}/export/abc.png`;
const PNG = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(32)]);
const MAX = 10 * 1024 * 1024;

async function reasonOf(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (error) {
    if (error instanceof CanvaExportDownloadError) return error.reason;
    throw error;
  }
  throw new Error('expected a refusal');
}

describe('parseAllowedExportHosts', () => {
  it('trims, lower-cases and drops empty entries, and an empty setting allows nothing', () => {
    expect(parseAllowedExportHosts(' Exports.Canva.example , ,other.example ')).toEqual(['exports.canva.example', 'other.example']);
    expect(parseAllowedExportHosts('')).toEqual([]);
  });
});

describe('downloadExportedPng', () => {
  afterEach(() => jest.restoreAllMocks());

  it('fails closed when no host has been verified, without any network call', async () => {
    const fetchMock = jest.spyOn(global, 'fetch');
    expect(await reasonOf(downloadExportedPng(URL_OK, []))).toBe('not_configured');
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('returns the bytes of a PNG from an allowlisted HTTPS host, with redirects refused', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(new Response(PNG));
    await expect(downloadExportedPng(URL_OK, [HOST])).resolves.toEqual(PNG);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(String(url)).toBe(URL_OK);
    expect(init).toMatchObject({ redirect: 'error' });
    expect(init?.signal).toBeInstanceOf(AbortSignal);
  });

  it.each([
    ['plain HTTP', `http://${HOST}/a.png`, 'not_https'],
    ['a file scheme', 'file:///etc/passwd', 'not_https'],
    ['credentials in the URL', `https://user:secret@${HOST}/a.png`, 'credentials_in_url'],
    ['a non-default port', `https://${HOST}:8443/a.png`, 'port_not_allowed'],
    ['a host not on the list', 'https://evil.example/a.png', 'host_not_allowed'],
    ['a look-alike host', `https://${HOST}.evil.example/a.png`, 'host_not_allowed'],
    ['an unparseable address', 'not a url', 'malformed_url'],
  ])('refuses %s before any network call', async (_label, url, reason) => {
    const fetchMock = jest.spyOn(global, 'fetch');
    expect(await reasonOf(downloadExportedPng(url, [HOST]))).toBe(reason);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('refuses a declared size over 10 MB before reading the body', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response(PNG, { headers: { 'content-length': String(MAX + 1) } }));
    expect(await reasonOf(downloadExportedPng(URL_OK, [HOST]))).toBe('too_large');
  });

  it('refuses a body over 10 MB even when no length was declared', async () => {
    const big = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.alloc(MAX)]);
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response(big));
    expect(await reasonOf(downloadExportedPng(URL_OK, [HOST]))).toBe('too_large');
  });

  it('refuses bytes that are not a PNG, whatever the link says', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(new Response(Buffer.from('<svg></svg>')));
    expect(await reasonOf(downloadExportedPng(`https://${HOST}/a.png`, [HOST]))).toBe('not_png');
  });

  it('reports a provider error status, and a network failure, without any body or URL', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValueOnce(new Response('secret-body', { status: 403 }));
    await expect(downloadExportedPng(URL_OK, [HOST])).rejects.toMatchObject({ reason: 'rejected', status: 403 });
    jest.spyOn(global, 'fetch').mockRejectedValueOnce(new TypeError('socket closed'));
    const failure = downloadExportedPng(URL_OK, [HOST]);
    await expect(failure).rejects.toMatchObject({ reason: 'unreachable' });
    await failure.catch((error: Error) => expect(error.message).not.toContain(HOST));
  });
});
