import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { ErrorCode } from '@marketpilot/contracts';
import type { Env } from '@/config';
import { DomainError } from '@/common';

const GRAPH_HOST = 'https://graph.facebook.com';
const LOGIN_HOST = 'https://www.facebook.com';
const REQUEST_TIMEOUT_MS = 10_000;

export interface MetaPage {
  id: string;
  name: string;
  pictureUrl: string | null;
  accessToken: string;
  instagram: { id: string; username: string | null; pictureUrl: string | null } | null;
}

interface RawPage {
  id: string;
  name: string;
  access_token?: string;
  picture?: { data?: { url?: string } };
  instagram_business_account?: { id: string; username?: string; profile_picture_url?: string };
}

const upstream = (what: string, reason?: string) =>
  new DomainError(ErrorCode.Internal, `Meta did not accept the ${what} request${reason ? ` (${reason})` : ''}`, 502);

// Meta's error body names the cause and carries no token.
async function reasonOf(response: Response): Promise<string> {
  const body = (await response.json().catch(() => null)) as { error?: { message?: string; code?: number } } | null;
  const { message, code } = body?.error ?? {};
  return message ? `code ${code}: ${message}` : `HTTP ${response.status}`;
}

// The one place that talks to Meta's Graph API for connecting accounts. Tokens pass through
// here and are never logged or put in an error message.
@Injectable()
export class MetaGraphClient {
  private readonly appId?: string;
  private readonly appSecret?: string;
  private readonly configId?: string;
  private readonly version: string;
  private readonly redirectUri: string;

  constructor(config: ConfigService<Env, true>) {
    this.appId = config.get('META_APP_ID', { infer: true });
    this.appSecret = config.get('META_APP_SECRET', { infer: true });
    this.configId = config.get('META_LOGIN_CONFIG_ID', { infer: true });
    this.version = config.get('META_GRAPH_API_VERSION', { infer: true });
    this.redirectUri = config.get('META_OAUTH_REDIRECT_URI', { infer: true });
  }

  get enabled(): boolean {
    return Boolean(this.appId && this.appSecret && this.configId);
  }

  loginUrl(state: string): string {
    const params = new URLSearchParams({
      client_id: this.appId ?? '',
      redirect_uri: this.redirectUri,
      state,
      response_type: 'code',
      // Facebook Login for Business takes the permissions from this configuration, not a scope list.
      config_id: this.configId ?? '',
      override_default_response_type: 'true',
    });
    return `${LOGIN_HOST}/${this.version}/dialog/oauth?${params}`;
  }

  async exchangeCode(code: string): Promise<string> {
    const body = await this.get('/oauth/access_token', {
      client_id: this.appId ?? '',
      client_secret: this.appSecret ?? '',
      redirect_uri: this.redirectUri,
      code,
    });
    return this.tokenOf(body, 'code exchange');
  }

  // Page tokens read with a long-lived user token do not expire, which is why we extend first.
  async extendUserToken(shortLived: string): Promise<string> {
    const body = await this.get('/oauth/access_token', {
      grant_type: 'fb_exchange_token',
      client_id: this.appId ?? '',
      client_secret: this.appSecret ?? '',
      fb_exchange_token: shortLived,
    });
    return this.tokenOf(body, 'token extension');
  }

  async userId(userToken: string): Promise<string> {
    const id = ((await this.get('/me', { access_token: userToken, fields: 'id' })) as { id?: unknown }).id;
    if (typeof id !== 'string' || !id) throw upstream('user lookup');
    return id;
  }

  async grantedScopes(userToken: string): Promise<string[]> {
    const body = (await this.get('/me/permissions', { access_token: userToken })) as {
      data?: { permission: string; status: string }[];
    };
    return (body.data ?? []).filter((entry) => entry.status === 'granted').map((entry) => entry.permission);
  }

  async listPages(userToken: string): Promise<MetaPage[]> {
    const body = (await this.get('/me/accounts', {
      access_token: userToken,
      fields: 'id,name,access_token,picture{url},instagram_business_account{id,username,profile_picture_url}',
      limit: '100',
    })) as { data?: RawPage[] };
    return (body.data ?? []).flatMap((page) => {
      if (!page.access_token) return [];
      const ig = page.instagram_business_account;
      return [
        {
          id: page.id,
          name: page.name,
          pictureUrl: page.picture?.data?.url ?? null,
          accessToken: page.access_token,
          instagram: ig ? { id: ig.id, username: ig.username ?? null, pictureUrl: ig.profile_picture_url ?? null } : null,
        },
      ];
    });
  }

  private tokenOf(body: unknown, what: string): string {
    const token = (body as { access_token?: unknown }).access_token;
    if (typeof token !== 'string' || !token) throw upstream(what);
    return token;
  }

  private async get(path: string, query: Record<string, string>): Promise<unknown> {
    const response = await fetch(`${GRAPH_HOST}/${this.version}${path}?${new URLSearchParams(query)}`, {
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    if (!response.ok) throw upstream(path.replace(/^\//, ''), await reasonOf(response));
    return response.json();
  }
}
