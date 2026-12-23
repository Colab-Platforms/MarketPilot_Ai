import { createHmac, timingSafeEqual } from 'node:crypto';

// Meta signs its server-to-server callbacks as `<signature>.<payload>`, both base64url, with
// HMAC-SHA256 under the app secret. Anyone can POST to a public URL, so nothing in the payload
// is trusted until this check passes.
export function parseSignedRequest(signedRequest: string, appSecret: string): { userId: string } | null {
  const [signature, body, ...extra] = signedRequest.split('.');
  if (!signature || !body || extra.length > 0) return null;

  const expected = createHmac('sha256', appSecret).update(body).digest();
  const given = Buffer.from(signature, 'base64url');
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null;

  try {
    const payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as { algorithm?: unknown; user_id?: unknown };
    if (payload.algorithm !== 'HMAC-SHA256') return null;
    return typeof payload.user_id === 'string' && payload.user_id ? { userId: payload.user_id } : null;
  } catch {
    return null;
  }
}
