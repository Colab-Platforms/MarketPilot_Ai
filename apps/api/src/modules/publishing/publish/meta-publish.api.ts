import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '@/config';

const GRAPH_HOST = 'https://graph.facebook.com';
const TIMEOUT_MS = 30_000;
const MESSAGE_LIMIT = 200;

// auth: the token no longer works. transient: Meta asked us to try again later.
// rejected: Meta refused this post. unknown: no answer, so the post may or may not exist.
export type MetaFailure = 'auth' | 'transient' | 'rejected' | 'unknown';

export class MetaApiError extends Error {
  constructor(
    message: string,
    readonly failure: MetaFailure,
    readonly code: number | null = null,
  ) {
    super(message);
  }
}

interface GraphError {
  message?: string;
  code?: number;
  is_transient?: boolean;
  error_user_msg?: string;
}

const AUTH_CODES = new Set([102, 190, 463, 467]);
const TRANSIENT_CODES = new Set([1, 2, 4, 17, 32, 341, 613]);

export function classify(error: GraphError): MetaFailure {
  if (error.code !== undefined && AUTH_CODES.has(error.code)) return 'auth';
  if (error.is_transient || (error.code !== undefined && TRANSIENT_CODES.has(error.code))) return 'transient';
  return 'rejected';
}

// The one place that sends publishing calls to Meta. Tokens go in the request body or query
// of the call and never into an error message.
@Injectable()
export class MetaPublishApi {
  private readonly version: string;

  constructor(config: ConfigService<Env, true>) {
    this.version = config.get('META_GRAPH_API_VERSION', { infer: true });
  }

  get<T>(path: string, params: Record<string, string>, token: string): Promise<T> {
    return this.send<T>('GET', path, params, token);
  }

  post<T>(path: string, params: Record<string, string>, token: string): Promise<T> {
    return this.send<T>('POST', path, params, token);
  }

  private async send<T>(method: 'GET' | 'POST', path: string, params: Record<string, string>, token: string): Promise<T> {
    const body = new URLSearchParams({ ...params, access_token: token });
    const url = `${GRAPH_HOST}/${this.version}${path}`;
    let response: Response;
    try {
      response = await fetch(method === 'GET' ? `${url}?${body}` : url, {
        method,
        headers: method === 'POST' ? { 'content-type': 'application/x-www-form-urlencoded' } : undefined,
        body: method === 'POST' ? body : undefined,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch {
      throw new MetaApiError('Meta did not answer in time', 'unknown');
    }
    if (response.ok) return (await response.json()) as T;
    const { error } = ((await response.json().catch(() => ({}))) as { error?: GraphError });
    const message = (error?.error_user_msg ?? error?.message ?? 'Meta refused the request').slice(0, MESSAGE_LIMIT);
    throw new MetaApiError(message, error ? classify(error) : 'rejected', error?.code ?? null);
  }
}
