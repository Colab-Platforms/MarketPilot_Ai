import { CanvaApiClient, CanvaApiError, CANVA_API_URL } from './canva-api.client';

const TOKEN = 'token-value-that-must-never-leak';
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });

describe('CanvaApiClient', () => {
  const client = new CanvaApiClient();
  afterEach(() => jest.restoreAllMocks());

  describe('startAssetUpload', () => {
    it('posts the raw bytes with the octet-stream type and a base64 name, and returns the job id', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(json({ job: { id: 'job-1', status: 'in_progress' } }));
      const bytes = Buffer.from([0xff, 0xd8, 0xff, 0xe0]);

      await expect(client.startAssetUpload(TOKEN, bytes, 'Library picture 1234')).resolves.toBe('job-1');

      const [url, init] = fetchMock.mock.calls[0] ?? [];
      expect(url).toBe(`${CANVA_API_URL}/asset-uploads`);
      expect(init).toMatchObject({ method: 'POST', redirect: 'error' });
      const headers = init?.headers as Record<string, string>;
      expect(headers.Authorization).toBe(`Bearer ${TOKEN}`);
      expect(headers['Content-Type']).toBe('application/octet-stream');
      expect(JSON.parse(headers['Asset-Upload-Metadata'] ?? '{}')).toEqual({
        name_base64: Buffer.from('Library picture 1234').toString('base64'),
      });
      expect(Buffer.from(init?.body as Uint8Array)).toEqual(bytes);
    });

    it('maps HTTP 429 to rate_limited', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(json({ code: 'too_many_requests' }, 429));
      await expect(client.startAssetUpload(TOKEN, Buffer.from('x'), 'n')).rejects.toMatchObject({
        reason: 'rate_limited',
        status: 429,
      });
    });

    it('maps other error statuses to rejected and keeps the body and token out of the message', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(json({ code: 'permission_denied', message: TOKEN }, 403));
      const failure = client.startAssetUpload(TOKEN, Buffer.from('x'), 'n');
      await expect(failure).rejects.toMatchObject({ reason: 'rejected', status: 403 });
      await failure.catch((error: Error) => expect(error.message).not.toContain(TOKEN));
    });

    it('maps a network failure to unreachable', async () => {
      jest.spyOn(global, 'fetch').mockRejectedValue(new TypeError('socket hang up'));
      await expect(client.startAssetUpload(TOKEN, Buffer.from('x'), 'n')).rejects.toMatchObject({ reason: 'unreachable' });
    });

    it('maps a response without a job id to malformed', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(json({ job: { status: 'in_progress' } }));
      await expect(client.startAssetUpload(TOKEN, Buffer.from('x'), 'n')).rejects.toMatchObject({ reason: 'malformed' });
    });
  });

  describe('uploadJob', () => {
    it('reports in_progress', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(json({ job: { id: 'job-1', status: 'in_progress' } }));
      await expect(client.uploadJob(TOKEN, 'job-1')).resolves.toEqual({ status: 'in_progress' });
    });

    it('returns the asset id on success', async () => {
      const fetchMock = jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(json({ job: { id: 'job-1', status: 'success', asset: { id: 'asset-9' } } }));
      await expect(client.uploadJob(TOKEN, 'job-1')).resolves.toEqual({ status: 'success', assetId: 'asset-9' });
      expect(fetchMock.mock.calls[0]?.[0]).toBe(`${CANVA_API_URL}/asset-uploads/job-1`);
    });

    it('returns the failure code on failed', async () => {
      jest
        .spyOn(global, 'fetch')
        .mockResolvedValue(json({ job: { id: 'job-1', status: 'failed', error: { code: 'file_too_big', message: 'big' } } }));
      await expect(client.uploadJob(TOKEN, 'job-1')).resolves.toEqual({ status: 'failed', code: 'file_too_big' });
    });

    it('treats success without an asset, and an unknown status, as malformed', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValueOnce(json({ job: { id: 'job-1', status: 'success' } }));
      await expect(client.uploadJob(TOKEN, 'job-1')).rejects.toMatchObject({ reason: 'malformed' });
      jest.spyOn(global, 'fetch').mockResolvedValueOnce(json({ job: { id: 'job-1', status: 'queued' } }));
      await expect(client.uploadJob(TOKEN, 'job-1')).rejects.toMatchObject({ reason: 'malformed' });
    });

    it('encodes the job id in the path', async () => {
      const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(json({ job: { id: 'a/b', status: 'in_progress' } }));
      await client.uploadJob(TOKEN, 'a/b?x=1');
      expect(fetchMock.mock.calls[0]?.[0]).toBe(`${CANVA_API_URL}/asset-uploads/a%2Fb%3Fx%3D1`);
    });
  });

  describe('createDesign', () => {
    it('creates a design from the asset and returns its edit address', async () => {
      const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(
        json({ design: { id: 'd1', urls: { edit_url: 'https://www.canva.com/design/d1/edit', view_url: 'https://x' } } }),
      );
      await expect(client.createDesign(TOKEN, 'asset-9')).resolves.toEqual({
        designId: 'd1',
        editUrl: 'https://www.canva.com/design/d1/edit',
      });
      const [url, init] = fetchMock.mock.calls[0] ?? [];
      expect(url).toBe(`${CANVA_API_URL}/designs`);
      expect(JSON.parse(String(init?.body))).toMatchObject({ asset_id: 'asset-9' });
    });

    it('maps a response without an edit address to malformed', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(json({ design: { id: 'd1', urls: {} } }));
      await expect(client.createDesign(TOKEN, 'asset-9')).rejects.toBeInstanceOf(CanvaApiError);
      await expect(client.createDesign(TOKEN, 'asset-9')).rejects.toMatchObject({ reason: 'malformed' });
    });

    it('maps a timeout to unreachable', async () => {
      jest.spyOn(global, 'fetch').mockRejectedValue(new DOMException('timed out', 'TimeoutError'));
      await expect(client.createDesign(TOKEN, 'asset-9')).rejects.toMatchObject({ reason: 'unreachable' });
    });
  });

  describe('getDesignEditUrl', () => {
    const designBody = { design: { id: 'd1', urls: { edit_url: 'https://www.canva.com/design/d1/edit' } } };

    it('reads the design by ID with the owner’s token and returns its edit address', async () => {
      const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(json(designBody));
      await expect(client.getDesignEditUrl(TOKEN, 'd1')).resolves.toBe('https://www.canva.com/design/d1/edit');
      const [url, init] = fetchMock.mock.calls[0] ?? [];
      expect(url).toBe(`${CANVA_API_URL}/designs/d1`);
      expect(init).toMatchObject({ method: 'GET', redirect: 'error' });
      expect((init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
    });

    it('carries Canva’s error code, and never its message, so a missing design can be told apart', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(json({ code: 'design_not_found', message: `no design for ${TOKEN}` }, 404));
      const failure = client.getDesignEditUrl(TOKEN, 'missing');
      await expect(failure).rejects.toMatchObject({ reason: 'rejected', status: 404, code: 'design_not_found' });
      await failure.catch((error: Error) => expect(error.message).not.toContain(TOKEN));
    });

    it('carries no code when the error body is not JSON', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(new Response('<html>oops</html>', { status: 502 }));
      await expect(client.getDesignEditUrl(TOKEN, 'd1')).rejects.toMatchObject({ status: 502, code: null });
    });

    it('maps a permission refusal to rejected with its code', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(json({ code: 'permission_denied' }, 403));
      await expect(client.getDesignEditUrl(TOKEN, 'd1')).rejects.toMatchObject({
        reason: 'rejected',
        status: 403,
        code: 'permission_denied',
      });
    });

    it('treats a response without an edit address as malformed', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(json({ design: { id: 'd1', urls: {} } }));
      await expect(client.getDesignEditUrl(TOKEN, 'd1')).rejects.toMatchObject({ reason: 'malformed' });
    });

    it('maps a rate limit to rate_limited', async () => {
      jest.spyOn(global, 'fetch').mockResolvedValue(json({ code: 'too_many_requests' }, 429));
      await expect(client.getDesignEditUrl(TOKEN, 'd1')).rejects.toMatchObject({ reason: 'rate_limited', status: 429 });
    });
  });
});

describe('CanvaApiClient export calls', () => {
  const client = new CanvaApiClient();
  afterEach(() => jest.restoreAllMocks());

  it('starts a PNG export of the design with the owner token', async () => {
    const fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(json({ job: { id: 'export-1', status: 'in_progress' } }));
    await expect(client.startPngExport(TOKEN, 'design-1')).resolves.toBe('export-1');
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe(`${CANVA_API_URL}/exports`);
    expect(init).toMatchObject({ method: 'POST', redirect: 'error' });
    expect(JSON.parse(String(init?.body))).toEqual({ design_id: 'design-1', format: { type: 'png' } });
    expect((init?.headers as Record<string, string>).Authorization).toBe(`Bearer ${TOKEN}`);
  });

  it('reports an export still in progress', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(json({ job: { id: 'export-1', status: 'in_progress' } }));
    await expect(client.exportState(TOKEN, 'export-1')).resolves.toEqual({ status: 'in_progress' });
  });

  it('returns the single download address on success, and encodes the job ID in the path', async () => {
    const fetchMock = jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(json({ job: { id: 'export-1', status: 'success', urls: ['https://exports.canva.example/a.png'] } }));
    await expect(client.exportState(TOKEN, 'export-1')).resolves.toEqual({
      status: 'success',
      downloadUrl: 'https://exports.canva.example/a.png',
    });
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe(`${CANVA_API_URL}/exports/export-1`);
  });

  it('refuses a design with several pages, which is not saved', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(json({ job: { id: 'e', status: 'success', urls: ['https://x.example/1.png', 'https://x.example/2.png'] } }));
    await expect(client.exportState(TOKEN, 'e')).rejects.toMatchObject({ reason: 'rejected', code: 'multi_page' });
  });

  it('reports a failed export with Canva\'s error code', async () => {
    jest
      .spyOn(global, 'fetch')
      .mockResolvedValue(json({ job: { id: 'e', status: 'failed', error: { code: 'license_required', message: 'x' } } }));
    await expect(client.exportState(TOKEN, 'e')).resolves.toEqual({ status: 'failed', code: 'license_required' });
  });

  it.each([
    ['a success with no URL', { job: { id: 'e', status: 'success' } }],
    ['a success with an empty URL list', { job: { id: 'e', status: 'success', urls: [] } }],
    ['an unknown status', { job: { id: 'e', status: 'queued' } }],
    ['a response with no job', { status: 'success' }],
  ])('treats %s as malformed', async (_label, body) => {
    jest.spyOn(global, 'fetch').mockResolvedValue(json(body));
    await expect(client.exportState(TOKEN, 'e')).rejects.toMatchObject({ reason: 'malformed' });
  });

  it('maps a rate limit on the export status check to rate_limited', async () => {
    jest.spyOn(global, 'fetch').mockResolvedValue(json({ code: 'too_many_requests' }, 429));
    await expect(client.exportState(TOKEN, 'e')).rejects.toMatchObject({ reason: 'rate_limited', status: 429 });
  });
});
