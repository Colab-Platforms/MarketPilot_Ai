import { randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { jwtVerify, SignJWT } from 'jose';
import type { Env } from '@/config';

export const FLOW_TTL_SECONDS = 10 * 60;

export interface MetaFlow {
  state: string;
  workspaceId: string;
  brandId: string;
  userId: string;
}

// Who started the connection travels in a signed, short-lived cookie, because Meta sends the
// browser back to the API with no sign-in header. `state` in the URL must match the cookie,
// so a link built by someone else cannot attach an account to this workspace.
@Injectable()
export class MetaFlowSigner {
  private readonly key: Uint8Array;

  constructor(config: ConfigService<Env, true>) {
    this.key = new TextEncoder().encode(config.get('JWT_ACCESS_SECRET', { infer: true }));
  }

  async sign(who: Omit<MetaFlow, 'state'>): Promise<{ state: string; cookie: string }> {
    const state = randomBytes(24).toString('base64url');
    const cookie = await new SignJWT({ ...who, state })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime(`${FLOW_TTL_SECONDS}s`)
      .sign(this.key);
    return { state, cookie };
  }

  async read(cookie: string | undefined): Promise<MetaFlow | null> {
    if (!cookie) return null;
    try {
      const { payload } = await jwtVerify(cookie, this.key, { algorithms: ['HS256'] });
      const { state, workspaceId, brandId, userId } = payload;
      if ([state, workspaceId, brandId, userId].some((value) => typeof value !== 'string')) return null;
      return { state, workspaceId, brandId, userId } as MetaFlow;
    } catch {
      return null;
    }
  }
}
