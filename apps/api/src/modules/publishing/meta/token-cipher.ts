import { createCipheriv, createDecipheriv, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '@/config';

const VERSION = 'v1';

// AES-256-GCM under one application key. The version prefix lets a KMS-backed key
// (ARCHITECTURE.md, KeyPort) replace this without rewriting stored rows in one step.
export function sealWith(key: Buffer, plain: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv('aes-256-gcm', key, iv);
  const body = Buffer.concat([cipher.update(plain, 'utf8'), cipher.final()]);
  return [VERSION, iv.toString('base64url'), cipher.getAuthTag().toString('base64url'), body.toString('base64url')].join('.');
}

export function openWith(key: Buffer, stored: string): string {
  const [version, iv, tag, body] = stored.split('.');
  if (version !== VERSION || !iv || !tag || !body) throw new Error('Unrecognised token format');
  const decipher = createDecipheriv('aes-256-gcm', key, Buffer.from(iv, 'base64url'));
  decipher.setAuthTag(Buffer.from(tag, 'base64url'));
  return Buffer.concat([decipher.update(Buffer.from(body, 'base64url')), decipher.final()]).toString('utf8');
}

@Injectable()
export class TokenCipher {
  private readonly key?: Buffer;

  constructor(config: ConfigService<Env, true>) {
    const encoded = config.get('META_TOKEN_ENCRYPTION_KEY', { infer: true });
    this.key = encoded ? Buffer.from(encoded, 'base64') : undefined;
  }

  get enabled(): boolean {
    return this.key !== undefined;
  }

  encrypt(plain: string): string {
    return sealWith(this.requireKey(), plain);
  }

  decrypt(stored: string): string {
    return openWith(this.requireKey(), stored);
  }

  private requireKey(): Buffer {
    if (!this.key) throw new Error('META_TOKEN_ENCRYPTION_KEY is not set');
    return this.key;
  }
}
