import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '@/config';
import { openWith, sealWith } from '@/modules/publishing';

// The same AES-256-GCM format as the Meta tokens, under a Canva-only key.
@Injectable()
export class CanvaTokenCipher {
  private readonly key?: Buffer;

  constructor(config: ConfigService<Env, true>) {
    const encoded = config.get('CANVA_TOKEN_ENCRYPTION_KEY', { infer: true });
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
    if (!this.key) throw new Error('CANVA_TOKEN_ENCRYPTION_KEY is not set');
    return this.key;
  }
}
