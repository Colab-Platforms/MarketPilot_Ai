import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT, type JWK, type KeyLike } from 'jose';
import { CanvaReturnTokenError, verifyReturnToken } from './canva-return-token';

const CLIENT_ID = 'OC-test-client';
const DESIGN = 'DAGtestdesign';
const STATE = 'AAAAAAAAAAAAAAAAAAAAAA.BBBBBBBBBBBBBBBBBBBBBB';

async function keyPair() {
  const { publicKey, privateKey } = await generateKeyPair('EdDSA', { crv: 'Ed25519', extractable: true });
  const jwk: JWK = { ...(await exportJWK(publicKey)), kid: 'test-key', alg: 'EdDSA', use: 'sig' };
  return { privateKey, keys: createLocalJWKSet({ keys: [jwk] }) };
}

function claims(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    aud: CLIENT_ID,
    type: 'rti',
    sub: 'canva-user-1',
    team_id: 'team-1',
    design_id: DESIGN,
    correlation_state: STATE,
    jti: 'token-1',
    ...overrides,
  };
}

async function sign(privateKey: KeyLike, payload: Record<string, unknown>, expiresIn = '1h'): Promise<string> {
  return new SignJWT(payload).setProtectedHeader({ alg: 'EdDSA', kid: 'test-key' }).setIssuedAt().setExpirationTime(expiresIn).sign(privateKey);
}

describe('verifyReturnToken', () => {
  it('accepts a valid token and returns the design and correlation state', async () => {
    const { privateKey, keys } = await keyPair();
    const result = await verifyReturnToken(await sign(privateKey, claims()), CLIENT_ID, keys);
    expect(result).toEqual({ designId: DESIGN, correlationState: STATE, subject: 'canva-user-1', tokenId: 'token-1' });
  });

  it('rejects a token signed by another key', async () => {
    const trusted = await keyPair();
    const attacker = await keyPair();
    const token = await sign(attacker.privateKey, claims());
    await expect(verifyReturnToken(token, CLIENT_ID, trusted.keys)).rejects.toMatchObject({ reason: 'invalid' });
  });

  it('rejects a token issued for another client', async () => {
    const { privateKey, keys } = await keyPair();
    await expect(verifyReturnToken(await sign(privateKey, claims({ aud: 'someone-else' })), CLIENT_ID, keys)).rejects.toMatchObject({
      reason: 'invalid',
    });
  });

  it('rejects an expired token with the expired reason', async () => {
    const { privateKey, keys } = await keyPair();
    const token = await new SignJWT(claims())
      .setProtectedHeader({ alg: 'EdDSA', kid: 'test-key' })
      .setIssuedAt(Math.floor(Date.now() / 1000) - 7200)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 3600)
      .sign(privateKey);
    const error = await verifyReturnToken(token, CLIENT_ID, keys).catch((cause: unknown) => cause);
    expect(error).toBeInstanceOf(CanvaReturnTokenError);
    expect((error as CanvaReturnTokenError).reason).toBe('expired');
  });

  it('rejects a token that is not a return token', async () => {
    const { privateKey, keys } = await keyPair();
    await expect(verifyReturnToken(await sign(privateKey, claims({ type: 'other' })), CLIENT_ID, keys)).rejects.toMatchObject({
      reason: 'invalid',
    });
  });

  it.each(['design_id', 'correlation_state', 'sub', 'jti'])('rejects a token missing %s', async (claim) => {
    const { privateKey, keys } = await keyPair();
    const payload = claims();
    delete payload[claim];
    await expect(verifyReturnToken(await sign(privateKey, payload), CLIENT_ID, keys)).rejects.toMatchObject({ reason: 'invalid' });
  });

  it('rejects a token that is not a JWT at all', async () => {
    const { keys } = await keyPair();
    await expect(verifyReturnToken('not-a-jwt', CLIENT_ID, keys)).rejects.toMatchObject({ reason: 'invalid' });
  });
});
