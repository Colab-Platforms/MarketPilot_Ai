import { randomBytes } from 'node:crypto';
import type { ConfigService } from '@nestjs/config';
import type { Env } from '@/config';
import { TokenCipher } from './token-cipher';

const withKey = (key?: string) =>
  new TokenCipher({ get: () => key } as unknown as ConfigService<Env, true>);

describe('TokenCipher', () => {
  const key = randomBytes(32).toString('base64');

  it('round-trips a token and never stores it in the clear', () => {
    const cipher = withKey(key);
    const stored = cipher.encrypt('EAAB-page-token');
    expect(stored).not.toContain('EAAB-page-token');
    expect(cipher.decrypt(stored)).toBe('EAAB-page-token');
  });

  it('uses a fresh iv, so equal tokens encrypt differently', () => {
    const cipher = withKey(key);
    expect(cipher.encrypt('same')).not.toBe(cipher.encrypt('same'));
  });

  it('refuses a token that was altered or encrypted under another key', () => {
    const stored = withKey(key).encrypt('secret');
    const [version, iv, tag, body] = stored.split('.');
    const flipped = `${body?.startsWith('A') ? 'B' : 'A'}${body?.slice(1)}`;
    expect(() => withKey(key).decrypt([version, iv, tag, flipped].join('.'))).toThrow();
    expect(() => withKey(randomBytes(32).toString('base64')).decrypt(stored)).toThrow();
  });

  it('reports itself unavailable without a key', () => {
    const cipher = withKey(undefined);
    expect(cipher.enabled).toBe(false);
    expect(() => cipher.encrypt('x')).toThrow('META_TOKEN_ENCRYPTION_KEY');
  });
});
