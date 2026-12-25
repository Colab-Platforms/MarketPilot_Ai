import { createRemoteJWKSet, errors, jwtVerify, type JWTVerifyGetKey } from 'jose';

// Canva's public keys for signed return tokens. Canva says the keys can rotate, so the set is looked up by key ID and
// cached by jose. The endpoint needs no authentication.
export const CANVA_KEYS_URL = 'https://api.canva.com/rest/v1/connect/keys';

export interface ReturnClaims {
  designId: string;
  correlationState: string;
  subject: string;
  tokenId: string;
}

export class CanvaReturnTokenError extends Error {
  constructor(readonly reason: 'expired' | 'invalid') {
    super(`Canva return token ${reason}`);
    this.name = 'CanvaReturnTokenError';
  }
}

export function remoteCanvaKeys(): JWTVerifyGetKey {
  return createRemoteJWKSet(new URL(CANVA_KEYS_URL));
}

// Checks the signature (Ed25519 from Canva's keys), the audience (our Client ID) and the expiry. Then it checks the
// claims this flow depends on. The token is a browser redirect, so nothing in it is trusted before this passes.
export async function verifyReturnToken(token: string, clientId: string, keys: JWTVerifyGetKey): Promise<ReturnClaims> {
  let payload: Record<string, unknown>;
  try {
    ({ payload } = await jwtVerify(token, keys, { audience: clientId, algorithms: ['EdDSA'] }));
  } catch (cause) {
    if (cause instanceof errors.JWTExpired) throw new CanvaReturnTokenError('expired');
    throw new CanvaReturnTokenError('invalid');
  }
  const { type, design_id: designId, correlation_state: correlationState, sub, jti } = payload;
  if (type !== 'rti') throw new CanvaReturnTokenError('invalid');
  if (![designId, correlationState, sub, jti].every((value) => typeof value === 'string' && value.length > 0)) {
    throw new CanvaReturnTokenError('invalid');
  }
  return {
    designId: designId as string,
    correlationState: correlationState as string,
    subject: sub as string,
    tokenId: jti as string,
  };
}
