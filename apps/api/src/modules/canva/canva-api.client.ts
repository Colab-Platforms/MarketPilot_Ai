import { Injectable } from '@nestjs/common';
import { z } from 'zod';

export const CANVA_API_URL = 'https://api.canva.com/rest/v1';

const REQUEST_TIMEOUT_MS = 15_000;
// An upload sends the whole picture, so it gets longer than a small request.
const UPLOAD_TIMEOUT_MS = 60_000;

export type CanvaApiFailure = 'rate_limited' | 'rejected' | 'unreachable' | 'malformed';

// Carries the reason, the HTTP status and Canva's error code only. The token and the response body never appear here.
export class CanvaApiError extends Error {
  constructor(readonly reason: CanvaApiFailure, readonly status: number | null, readonly code: string | null = null) {
    super(`Canva API ${reason}${status ? ` (HTTP ${status})` : ''}`);
    this.name = 'CanvaApiError';
  }
}

export type UploadJobState =
  | { status: 'in_progress' }
  | { status: 'success'; assetId: string }
  | { status: 'failed'; code: string };

const jobResponseSchema = z.object({
  job: z.object({
    id: z.string().min(1),
    status: z.string(),
    asset: z.object({ id: z.string().min(1) }).optional(),
    error: z.object({ code: z.string() }).optional(),
  }),
});

const designResponseSchema = z.object({
  design: z.object({ id: z.string().min(1), urls: z.object({ edit_url: z.string().url() }) }),
});

const errorBodySchema = z.object({ code: z.string().optional() });

const exportResponseSchema = z.object({
  job: z.object({
    id: z.string().min(1),
    status: z.string(),
    urls: z.array(z.string()).optional(),
    error: z.object({ code: z.string() }).optional(),
  }),
});

export type ExportJobState =
  | { status: 'in_progress' }
  | { status: 'success'; downloadUrl: string }
  | { status: 'failed'; code: string };

interface CanvaRequest {
  method: 'GET' | 'POST';
  headers: Record<string, string>;
  body?: string | Uint8Array;
}

@Injectable()
export class CanvaApiClient {
  // Canva detects the picture type from its bytes, so the upload always declares a generic binary type.
  async startAssetUpload(accessToken: string, bytes: Buffer, name: string): Promise<string> {
    const metadata = JSON.stringify({ name_base64: Buffer.from(name, 'utf8').toString('base64') });
    const json = await this.call(
      `${CANVA_API_URL}/asset-uploads`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${accessToken}`,
          'Content-Type': 'application/octet-stream',
          'Asset-Upload-Metadata': metadata,
        },
        body: new Uint8Array(bytes),
      },
      UPLOAD_TIMEOUT_MS,
    );
    return parseJob(json).id;
  }

  async uploadJob(accessToken: string, jobId: string): Promise<UploadJobState> {
    const json = await this.call(
      `${CANVA_API_URL}/asset-uploads/${encodeURIComponent(jobId)}`,
      { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` } },
      REQUEST_TIMEOUT_MS,
    );
    const job = parseJob(json);
    if (job.status === 'in_progress') return { status: 'in_progress' };
    if (job.status === 'success' && job.asset) return { status: 'success', assetId: job.asset.id };
    if (job.status === 'failed') return { status: 'failed', code: job.error?.code ?? 'unknown' };
    throw new CanvaApiError('malformed', null);
  }

  async createDesign(accessToken: string, assetId: string): Promise<{ designId: string; editUrl: string }> {
    const json = await this.call(
      `${CANVA_API_URL}/designs`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: 'Library image', asset_id: assetId }),
      },
      REQUEST_TIMEOUT_MS,
    );
    return parseDesign(json);
  }

  // A fresh edit address for a design this token's owner created. Canva answers 404 design_not_found when the
  // design is gone, and 403 permission_denied when this account cannot open it.
  async getDesignEditUrl(accessToken: string, designId: string): Promise<string> {
    const json = await this.call(
      `${CANVA_API_URL}/designs/${encodeURIComponent(designId)}`,
      { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` } },
      REQUEST_TIMEOUT_MS,
    );
    return parseDesign(json).editUrl;
  }

  // Starts a PNG export of the design. Canva answers asynchronously, so the job is checked with exportState.
  async startPngExport(accessToken: string, designId: string): Promise<string> {
    const json = await this.call(
      `${CANVA_API_URL}/exports`,
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${accessToken}`, 'Content-Type': 'application/json' },
        body: JSON.stringify({ design_id: designId, format: { type: 'png' } }),
      },
      REQUEST_TIMEOUT_MS,
    );
    return parseExport(json).id;
  }

  async exportState(accessToken: string, jobId: string): Promise<ExportJobState> {
    const json = await this.call(
      `${CANVA_API_URL}/exports/${encodeURIComponent(jobId)}`,
      { method: 'GET', headers: { Authorization: `Bearer ${accessToken}` } },
      REQUEST_TIMEOUT_MS,
    );
    const job = parseExport(json);
    if (job.status === 'in_progress') return { status: 'in_progress' };
    if (job.status === 'failed') return { status: 'failed', code: job.error?.code ?? 'unknown' };
    if (job.status !== 'success' || !job.urls || job.urls.length === 0) throw new CanvaApiError('malformed', null);
    // A single-page export has one URL. More than one means the design has several pages, which is not saved.
    if (job.urls.length > 1) throw new CanvaApiError('rejected', null, 'multi_page');
    return { status: 'success', downloadUrl: job.urls[0] ?? '' };
  }

  private async call(url: string, request: CanvaRequest, timeoutMs: number): Promise<unknown> {
    let response: Response;
    try {
      response = await fetch(url, { ...request, redirect: 'error', signal: AbortSignal.timeout(timeoutMs) });
    } catch {
      throw new CanvaApiError('unreachable', null);
    }
    if (!response.ok) {
      const code = await errorCodeOf(response);
      throw new CanvaApiError(response.status === 429 ? 'rate_limited' : 'rejected', response.status, code);
    }
    try {
      return await response.json();
    } catch {
      throw new CanvaApiError('malformed', response.status);
    }
  }
}

function parseJob(json: unknown) {
  const parsed = jobResponseSchema.safeParse(json);
  if (!parsed.success) throw new CanvaApiError('malformed', null);
  return parsed.data.job;
}

function parseExport(json: unknown) {
  const parsed = exportResponseSchema.safeParse(json);
  if (!parsed.success) throw new CanvaApiError('malformed', null);
  return parsed.data.job;
}

function parseDesign(json: unknown): { designId: string; editUrl: string } {
  const parsed = designResponseSchema.safeParse(json);
  if (!parsed.success) throw new CanvaApiError('malformed', null);
  return { designId: parsed.data.design.id, editUrl: parsed.data.design.urls.edit_url };
}

// Only the error code is read from an error body. The message is discarded, since it can echo request details.
async function errorCodeOf(response: Response): Promise<string | null> {
  const parsed = errorBodySchema.safeParse(await response.json().catch(() => null));
  return parsed.success ? (parsed.data.code ?? null) : null;
}
