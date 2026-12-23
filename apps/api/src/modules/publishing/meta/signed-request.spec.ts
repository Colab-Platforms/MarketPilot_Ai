import { createHmac } from 'node:crypto';
import { parseSignedRequest } from './signed-request';

const SECRET = 'app-secret';

function sign(payload: object, secret = SECRET, algorithm = 'HMAC-SHA256'): string {
  const body = Buffer.from(JSON.stringify({ algorithm, ...payload })).toString('base64url');
  const signature = createHmac('sha256', secret).update(body).digest('base64url');
  return `${signature}.${body}`;
}

describe('parseSignedRequest', () => {
  it('returns the user id from a request signed with the app secret', () => {
    expect(parseSignedRequest(sign({ user_id: '123' }), SECRET)).toEqual({ userId: '123' });
  });

  it('rejects a request signed with another secret', () => {
    expect(parseSignedRequest(sign({ user_id: '123' }, 'other'), SECRET)).toBeNull();
  });

  it('rejects a payload changed after signing', () => {
    const [signature] = sign({ user_id: '123' }).split('.');
    const forged = Buffer.from(JSON.stringify({ algorithm: 'HMAC-SHA256', user_id: '999' })).toString('base64url');
    expect(parseSignedRequest(`${signature}.${forged}`, SECRET)).toBeNull();
  });

  it('rejects another algorithm, a missing user and malformed input', () => {
    expect(parseSignedRequest(sign({ user_id: '123' }, SECRET, 'none'), SECRET)).toBeNull();
    expect(parseSignedRequest(sign({}), SECRET)).toBeNull();
    expect(parseSignedRequest('not-a-signed-request', SECRET)).toBeNull();
    expect(parseSignedRequest('', SECRET)).toBeNull();
  });
});
