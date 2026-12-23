import { createHash, randomBytes } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { jwtVerify, SignJWT } from 'jose';
import type { Env } from '@/config';

export const CANVA_FLOW_TTL_SECONDS = 10 * 60;

export interface CanvaFlow {
  state: string;
  verifier: string;
  workspaceId: string;
  userId: string;
}

// RFC 7636: the challenge is the SHA-256 of the verifier, base64url without padding.
export function codeChallengeOf(verifier: string): string {
  return createHash('sha256').update(verifier).digest('base64url');
}

// 48 random bytes give a 64-character verifier, inside the 43–128 range the spec allows.
export function newVerifier(): string {
  return randomBytes(48).toString('base64url');
}

// The verifier, state and owner travel in a signed, short-lived, httpOnly cookie, so the API stays stateless.
// The callback accepts a code only when its `state` matches the cookie, so a link built by someone else
// cannot attach a Canva account to this workspace.
@Injectable()
export class CanvaFlowSigner {
  private readonly key: Uint8Array;

  constructor(config: ConfigService<Env, true>) {
    this.key = new TextEncoder().encode(config.get('JWT_ACCESS_SECRET', { infer: true }));
  }

  async sign(who: { workspaceId: string; userId: string }): Promise<{ state: string; verifier: string; cookie: string }> {
    const state = randomBytes(24).toString('base64url');
    const verifier = newVerifier();
    const cookie = await new SignJWT({ ...who, state, verifier })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime(`${CANVA_FLOW_TTL_SECONDS}s`)
      .sign(this.key);
    return { state, verifier, cookie };
  }

  async read(cookie: string | undefined): Promise<CanvaFlow | null> {
    if (!cookie) return null;
    try {
      const { payload } = await jwtVerify(cookie, this.key, { algorithms: ['HS256'] });
      const { state, verifier, workspaceId, userId } = payload;
      if ([state, verifier, workspaceId, userId].some((value) => typeof value !== 'string')) return null;
      return { state, verifier, workspaceId, userId } as CanvaFlow;
    } catch {
      return null;
    }
  }
}
