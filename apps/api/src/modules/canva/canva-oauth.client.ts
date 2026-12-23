import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import { CANVA_SCOPES } from '@marketpilot/contracts';
import type { Env } from '@/config';
import { codeChallengeOf } from './canva-flow';

export const CANVA_AUTHORIZE_URL = 'https://www.canva.com/api/oauth/authorize';
export const CANVA_TOKEN_URL = 'https://api.canva.com/rest/v1/oauth/token';
export const CANVA_REVOKE_URL = 'https://api.canva.com/rest/v1/oauth/revoke';

const REQUEST_TIMEOUT_MS = 15_000;

const tokenResponseSchema = z.object({
  access_token: z.string().min(1),
  refresh_token: z.string().min(1),
  expires_in: z.number().positive(),
});

export interface CanvaTokens {
  accessToken: string;
  refreshToken: string;
  expiresAt: Date;
}

// `invalid_grant` means the refresh token or code is no longer valid, so the owner must connect again.
export class CanvaOAuthError extends Error {
  constructor(
    readonly reason: 'invalid_grant' | 'rejected' | 'unreachable' | 'malformed',
    readonly status: number | null,
  ) {
    super(`Canva OAuth ${reason}${status ? ` (HTTP ${status})` : ''}`);
    this.name = 'CanvaOAuthError';
  }
}

@Injectable()
export class CanvaOAuthClient {
  private readonly clientId?: string;
  private readonly clientSecret?: string;
  private readonly redirectUri: string;

  constructor(config: ConfigService<Env, true>) {
    this.clientId = config.get('CANVA_CLIENT_ID', { infer: true });
    this.clientSecret = config.get('CANVA_CLIENT_SECRET', { infer: true });
    this.redirectUri = config.get('CANVA_REDIRECT_URI', { infer: true });
  }

  get enabled(): boolean {
    return Boolean(this.clientId && this.clientSecret);
  }

  authorizeUrl(state: string, verifier: string): string {
    const params = new URLSearchParams({
      code_challenge: codeChallengeOf(verifier),
      code_challenge_method: 'S256',
      scope: CANVA_SCOPES.join(' '),
      response_type: 'code',
      client_id: this.clientId ?? '',
      redirect_uri: this.redirectUri,
      state,
    });
    return `${CANVA_AUTHORIZE_URL}?${params}`;
  }

  async exchangeCode(code: string, verifier: string): Promise<CanvaTokens> {
    return this.requestTokens({
      grant_type: 'authorization_code',
      code,
      code_verifier: verifier,
      redirect_uri: this.redirectUri,
    });
  }

  async refresh(refreshToken: string): Promise<CanvaTokens> {
    return this.requestTokens({ grant_type: 'refresh_token', refresh_token: refreshToken });
  }

  // Revoking the refresh token also invalidates the access tokens made from it.
  async revoke(refreshToken: string): Promise<void> {
    const response = await this.send(CANVA_REVOKE_URL, { token: refreshToken, token_type_hint: 'refresh_token' });
    if (!response.ok) throw new CanvaOAuthError('rejected', response.status);
  }

  private async requestTokens(form: Record<string, string>): Promise<CanvaTokens> {
    const response = await this.send(CANVA_TOKEN_URL, form);
    if (!response.ok) {
      const body = await response.json().catch(() => ({}) as Record<string, unknown>);
      const invalid = (body as { error?: unknown }).error === 'invalid_grant';
      throw new CanvaOAuthError(invalid ? 'invalid_grant' : 'rejected', response.status);
    }
    const parsed = tokenResponseSchema.safeParse(await response.json().catch(() => null));
    if (!parsed.success) throw new CanvaOAuthError('malformed', response.status);
    return {
      accessToken: parsed.data.access_token,
      refreshToken: parsed.data.refresh_token,
      expiresAt: new Date(Date.now() + parsed.data.expires_in * 1000),
    };
  }

  // Client credentials go in HTTP basic authentication, as Canva's token and revoke endpoints require.
  private async send(url: string, form: Record<string, string>): Promise<Response> {
    if (!this.enabled) throw new CanvaOAuthError('rejected', null);
    const basic = Buffer.from(`${this.clientId}:${this.clientSecret}`).toString('base64');
    try {
      return await fetch(url, {
        method: 'POST',
        headers: {
          Authorization: `Basic ${basic}`,
          'Content-Type': 'application/x-www-form-urlencoded',
        },
        body: new URLSearchParams(form),
        signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
      });
    } catch {
      throw new CanvaOAuthError('unreachable', null);
    }
  }
}
