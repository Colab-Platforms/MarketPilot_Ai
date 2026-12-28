import { DomainError } from '@/common';
import { CanvaApiError, type CanvaApiClient, type ExportJobState } from './canva-api.client';
import { CanvaExportService, type CanvaExportTiming } from './canva-export.service';

const TOKEN = 'canva-token-that-must-never-appear';
const fast: CanvaExportTiming = { pollMs: 0, maxPollMs: 0, maxWaitMs: 1_000 };
const DOWNLOAD = 'https://exports.canva.example/export/abc.png';

function setup(timing: CanvaExportTiming = fast) {
  const canva = {
    startPngExport: jest.fn().mockResolvedValue('export-1'),
    exportState: jest.fn<Promise<ExportJobState>, [string, string]>().mockResolvedValue({ status: 'success', downloadUrl: DOWNLOAD }),
  };
  const service = new CanvaExportService(canva as unknown as CanvaApiClient, timing);
  return { service, canva };
}

async function failureOf(work: Promise<unknown>): Promise<DomainError> {
  try {
    await work;
  } catch (error) {
    if (error instanceof DomainError) return error;
    throw error;
  }
  throw new Error('expected the export to fail');
}

describe('CanvaExportService.exportPng', () => {
  it('starts a PNG export of the design and returns the download address once Canva is done', async () => {
    const { service, canva } = setup();
    await expect(service.exportPng(TOKEN, 'design-1')).resolves.toBe(DOWNLOAD);
    expect(canva.startPngExport).toHaveBeenCalledWith(TOKEN, 'design-1');
    expect(canva.exportState).toHaveBeenCalledWith(TOKEN, 'export-1');
  });

  it('waits while the export is in progress', async () => {
    const { service, canva } = setup();
    canva.exportState
      .mockResolvedValueOnce({ status: 'in_progress' })
      .mockResolvedValueOnce({ status: 'in_progress' })
      .mockResolvedValueOnce({ status: 'success', downloadUrl: DOWNLOAD });
    await expect(service.exportPng(TOKEN, 'design-1')).resolves.toBe(DOWNLOAD);
    expect(canva.exportState).toHaveBeenCalledTimes(3);
  });

  it.each([
    ['license_required', 409],
    ['approval_required', 409],
    ['internal_failure', 502],
    ['some_unknown_code', 502],
  ])('maps a failed export with code %s to HTTP %i', async (code, status) => {
    const { service, canva } = setup();
    canva.exportState.mockResolvedValue({ status: 'failed', code });
    expect((await failureOf(service.exportPng(TOKEN, 'design-1'))).status).toBe(status);
  });

  it('says a single-page design is required when Canva returns several pages', async () => {
    const { service, canva } = setup();
    canva.exportState.mockRejectedValue(new CanvaApiError('rejected', null, 'multi_page'));
    const error = await failureOf(service.exportPng(TOKEN, 'design-1'));
    expect(error).toMatchObject({ status: 422 });
    expect(error.message).toContain('single-page');
  });

  it('stops with 504 at the deadline, without a download', async () => {
    const { service, canva } = setup({ pollMs: 0, maxPollMs: 0, maxWaitMs: 0 });
    canva.exportState.mockResolvedValue({ status: 'in_progress' });
    expect((await failureOf(service.exportPng(TOKEN, 'design-1'))).status).toBe(504);
  });

  it('maps a rate limit from Canva to 429, and a rejected token to a reconnect request', async () => {
    const { service, canva } = setup();
    canva.startPngExport.mockRejectedValueOnce(new CanvaApiError('rate_limited', 429));
    expect((await failureOf(service.exportPng(TOKEN, 'design-1'))).status).toBe(429);
    canva.startPngExport.mockRejectedValueOnce(new CanvaApiError('rejected', 401));
    expect(await failureOf(service.exportPng(TOKEN, 'design-1'))).toMatchObject({ status: 409, code: 'conflict' });
  });

  it('keeps the token out of every error message', async () => {
    const { service, canva } = setup();
    canva.startPngExport.mockRejectedValue(new CanvaApiError('unreachable', null));
    const error = await failureOf(service.exportPng(TOKEN, 'design-1'));
    expect(error.message).not.toContain(TOKEN);
  });
});
