import { MAX_IMAGE_BYTES } from '@marketpilot/contracts';
import { sniffImageMediaType } from '@/infra/storage';

const DOWNLOAD_TIMEOUT_MS = 30_000;

export type ExportDownloadFailure =
  | 'not_configured'
  | 'malformed_url'
  | 'not_https'
  | 'credentials_in_url'
  | 'port_not_allowed'
  | 'host_not_allowed'
  | 'unreachable'
  | 'rejected'
  | 'too_large'
  | 'not_png';

// Carries the reason and the HTTP status only. The URL is never in the message, because Canva's download URL is a
// temporary access link.
export class CanvaExportDownloadError extends Error {
  constructor(readonly reason: ExportDownloadFailure, readonly status: number | null = null) {
    super(`Canva export download refused: ${reason}${status ? ` (HTTP ${status})` : ''}`);
    this.name = 'CanvaExportDownloadError';
  }
}

// The configured list is trimmed and lower-cased. An empty list means no host is verified yet, so nothing is downloaded.
export function parseAllowedExportHosts(raw: string): string[] {
  return raw
    .split(',')
    .map((host) => host.trim().toLowerCase())
    .filter((host) => host.length > 0);
}

// Downloads one exported design. Every check is a refusal: HTTPS only, no credentials, the default port, an exact
// allowlisted host, no redirects, a timeout, a size cap, and a PNG signature in the bytes themselves.
export async function downloadExportedPng(rawUrl: string, allowedHosts: readonly string[]): Promise<Buffer> {
  if (allowedHosts.length === 0) throw new CanvaExportDownloadError('not_configured');
  const url = parseUrl(rawUrl);
  if (url.protocol !== 'https:') throw new CanvaExportDownloadError('not_https');
  if (url.username || url.password) throw new CanvaExportDownloadError('credentials_in_url');
  if (url.port !== '') throw new CanvaExportDownloadError('port_not_allowed');
  if (!allowedHosts.includes(url.hostname.toLowerCase())) throw new CanvaExportDownloadError('host_not_allowed');

  let response: Response;
  try {
    response = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(DOWNLOAD_TIMEOUT_MS) });
  } catch {
    throw new CanvaExportDownloadError('unreachable');
  }
  if (!response.ok) throw new CanvaExportDownloadError('rejected', response.status);
  const declared = Number(response.headers.get('content-length'));
  if (Number.isFinite(declared) && declared > MAX_IMAGE_BYTES) throw new CanvaExportDownloadError('too_large');

  let bytes: Buffer;
  try {
    bytes = Buffer.from(await response.arrayBuffer());
  } catch {
    throw new CanvaExportDownloadError('unreachable');
  }
  if (bytes.length > MAX_IMAGE_BYTES) throw new CanvaExportDownloadError('too_large');
  if (sniffImageMediaType(bytes) !== 'image/png') throw new CanvaExportDownloadError('not_png');
  return bytes;
}

function parseUrl(raw: string): URL {
  try {
    return new URL(raw);
  } catch {
    throw new CanvaExportDownloadError('malformed_url');
  }
}
