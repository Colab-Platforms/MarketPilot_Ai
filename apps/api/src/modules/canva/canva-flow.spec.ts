import { SignJWT } from 'jose';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '@/config';
import { CanvaFlowSigner, codeChallengeOf, newVerifier } from './canva-flow';

const SECRET = 'a'.repeat(40);
const config = { get: () => SECRET } as unknown as ConfigService<Env, true>;
const who = { workspaceId: '11111111-1111-4111-8111-111111111111', userId: '22222222-2222-4222-8222-222222222222' };

describe('codeChallengeOf', () => {
  it('matches the RFC 7636 example', () => {
    expect(codeChallengeOf('dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk')).toBe('E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM');
  });
});

describe('newVerifier', () => {
  it('is long enough and uses only unreserved characters', () => {
    const verifier = newVerifier();
    expect(verifier.length).toBeGreaterThanOrEqual(43);
    expect(verifier).toMatch(/^[A-Za-z0-9_-]+$/);
    expect(newVerifier()).not.toBe(verifier);
  });
});

describe('CanvaFlowSigner', () => {
  const signer = new CanvaFlowSigner(config);

  it('reads back what it signed', async () => {
    const { state, verifier, cookie } = await signer.sign(who);
    await expect(signer.read(cookie)).resolves.toEqual({ state, verifier, ...who });
  });

  it('rejects a missing or tampered cookie', async () => {
    const { cookie } = await signer.sign(who);
    expect(await signer.read(undefined)).toBeNull();
    expect(await signer.read(`${cookie.slice(0, -2)}xx`)).toBeNull();
  });

  it('rejects a cookie signed with another secret', async () => {
    const other = new CanvaFlowSigner({ get: () => 'b'.repeat(40) } as unknown as ConfigService<Env, true>);
    const { cookie } = await other.sign(who);
    expect(await signer.read(cookie)).toBeNull();
  });

  it('rejects an expired cookie', async () => {
    const key = new TextEncoder().encode(SECRET);
    const expired = await new SignJWT({ ...who, state: 's', verifier: 'v' })
      .setProtectedHeader({ alg: 'HS256' })
      .setIssuedAt(Math.floor(Date.now() / 1000) - 3600)
      .setExpirationTime(Math.floor(Date.now() / 1000) - 60)
      .sign(key);
    expect(await signer.read(expired)).toBeNull();
  });
});
