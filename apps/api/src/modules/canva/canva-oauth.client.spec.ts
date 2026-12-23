import type { ConfigService } from '@nestjs/config';
import type { Env } from '@/config';
import { CanvaOAuthClient, CANVA_REVOKE_URL, CANVA_TOKEN_URL } from './canva-oauth.client';

const config = {
  get: (key: string) =>
    ({
      CANVA_CLIENT_ID: 'client-id',
      CANVA_CLIENT_SECRET: 'client-secret',
      CANVA_REDIRECT_URI: 'http://localhost:4000/v1/integrations/canva/callback',
    })[key],
} as unknown as ConfigService<Env, true>;

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

describe('CanvaOAuthClient', () => {
  let fetchSpy: jest.SpyInstance;
  beforeEach(() => {
    fetchSpy = jest.spyOn(global, 'fetch');
  });
  afterEach(() => fetchSpy.mockRestore());

  it('builds the authorize URL with PKCE, the five scopes and the state', () => {
    const url = new URL(new CanvaOAuthClient(config).authorizeUrl('state-1', 'verifier-1'));
    expect(url.origin + url.pathname).toBe('https://www.canva.com/api/oauth/authorize');
    expect(url.searchParams.get('code_challenge_method')).toBe('S256');
    expect(url.searchParams.get('state')).toBe('state-1');
    expect(url.searchParams.get('client_id')).toBe('client-id');
    expect(url.searchParams.get('scope')).toBe('asset:read asset:write design:content:read design:content:write design:meta:read');
  });

  it('exchanges a code with basic authentication and the verifier', async () => {
    fetchSpy.mockResolvedValue(json(200, { access_token: 'a', refresh_token: 'r', expires_in: 3600 }));
    const tokens = await new CanvaOAuthClient(config).exchangeCode('code-1', 'verifier-1');
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(CANVA_TOKEN_URL);
    expect((init.headers as Record<string, string>).Authorization).toBe(`Basic ${Buffer.from('client-id:client-secret').toString('base64')}`);
    const form = new URLSearchParams(init.body as string);
    expect(form.get('grant_type')).toBe('authorization_code');
    expect(form.get('code_verifier')).toBe('verifier-1');
    expect(tokens.accessToken).toBe('a');
    expect(tokens.refreshToken).toBe('r');
  });

  it('reports invalid_grant so the owner is asked to connect again', async () => {
    fetchSpy.mockResolvedValue(json(400, { error: 'invalid_grant' }));
    await expect(new CanvaOAuthClient(config).refresh('old')).rejects.toMatchObject({ reason: 'invalid_grant', status: 400 });
  });

  it('never puts a token into an error message', async () => {
    fetchSpy.mockResolvedValue(json(500, { error: 'server', access_token: 'secret-value' }));
    try {
      await new CanvaOAuthClient(config).refresh('secret-refresh');
      throw new Error('expected a failure');
    } catch (error) {
      expect(String((error as Error).message)).not.toMatch(/secret/);
    }
  });

  it('rejects a token response without the fields it needs', async () => {
    fetchSpy.mockResolvedValue(json(200, { access_token: 'a' }));
    await expect(new CanvaOAuthClient(config).refresh('r')).rejects.toMatchObject({ reason: 'malformed' });
  });

  it('revokes the refresh token at the revoke endpoint', async () => {
    fetchSpy.mockResolvedValue(new Response(null, { status: 200 }));
    await new CanvaOAuthClient(config).revoke('r-1');
    const [url, init] = fetchSpy.mock.calls[0] as [string, RequestInit];
    expect(url).toBe(CANVA_REVOKE_URL);
    expect(new URLSearchParams(init.body as string).get('token')).toBe('r-1');
  });

  it('refuses to call Canva when credentials are not configured', async () => {
    const disabled = new CanvaOAuthClient({ get: () => undefined } as unknown as ConfigService<Env, true>);
    expect(disabled.enabled).toBe(false);
    await expect(disabled.refresh('r')).rejects.toMatchObject({ reason: 'rejected' });
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
