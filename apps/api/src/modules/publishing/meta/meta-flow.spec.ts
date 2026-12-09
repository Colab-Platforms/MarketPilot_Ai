import type { ConfigService } from '@nestjs/config';
import type { Env } from '@/config';
import { MetaFlowSigner } from './meta-flow';
import { MetaGraphClient } from './meta-graph.client';

const settings = (values: Record<string, string>) => ({ get: (key: string) => values[key] }) as unknown as ConfigService<Env, true>;

const who = { workspaceId: 'w1', brandId: 'b1', userId: 'u1' };

describe('MetaFlowSigner', () => {
  const signer = new MetaFlowSigner(settings({ JWT_ACCESS_SECRET: 'a'.repeat(32) }));

  it('returns who started the connection, with the state that went to Meta', async () => {
    const { state, cookie } = await signer.sign(who);
    expect(await signer.read(cookie)).toEqual({ ...who, state });
  });

  it('rejects a missing, forged or foreign-signed cookie', async () => {
    const { cookie } = await signer.sign(who);
    const other = new MetaFlowSigner(settings({ JWT_ACCESS_SECRET: 'b'.repeat(32) }));
    expect(await signer.read(undefined)).toBeNull();
    expect(await signer.read('not-a-jwt')).toBeNull();
    expect(await other.read(cookie)).toBeNull();
  });
});

describe('MetaGraphClient.loginUrl', () => {
  const graph = new MetaGraphClient(
    settings({
      META_APP_ID: '123',
      META_APP_SECRET: 'secret',
      META_LOGIN_CONFIG_ID: '456',
      META_GRAPH_API_VERSION: 'v23.0',
      META_OAUTH_REDIRECT_URI: 'http://localhost:4000/v1/integrations/meta/callback',
    }),
  );

  it('sends the login configuration instead of a scope list, and never the secret', () => {
    const url = new URL(graph.loginUrl('state-1'));
    expect(url.pathname).toBe('/v23.0/dialog/oauth');
    expect(url.searchParams.get('config_id')).toBe('456');
    expect(url.searchParams.get('state')).toBe('state-1');
    expect(url.searchParams.get('redirect_uri')).toBe('http://localhost:4000/v1/integrations/meta/callback');
    expect(url.searchParams.has('scope')).toBe(false);
    expect(url.toString()).not.toContain('secret');
  });

  it('is off until app id, secret and configuration are all set', () => {
    expect(graph.enabled).toBe(true);
    expect(new MetaGraphClient(settings({ META_APP_ID: '123' })).enabled).toBe(false);
  });
});
