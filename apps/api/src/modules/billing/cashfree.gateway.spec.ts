import { createHmac } from 'node:crypto';
import { ConfigService } from '@nestjs/config';
import { CashfreeGateway } from './cashfree.gateway';

const SECRET = 'test-secret-key';
const gateway = new CashfreeGateway(
  new ConfigService({ CASHFREE_APP_ID: 'app', CASHFREE_SECRET_KEY: SECRET, CASHFREE_ENV: 'sandbox' }) as never,
);
const body = Buffer.from('{"data":{"order":{"order_id":"mp_x"}}}');
const sign = (timestamp: string, raw: Buffer) => createHmac('sha256', SECRET).update(timestamp).update(raw).digest('base64');

describe('CashfreeGateway.verifyWebhook', () => {
  it('accepts a body signed with the secret key', () => {
    expect(gateway.verifyWebhook(body, sign('1700000000', body), '1700000000')).toBe(true);
  });

  it('rejects a tampered body, a wrong timestamp and missing headers', () => {
    const signature = sign('1700000000', body);
    expect(gateway.verifyWebhook(Buffer.from('{"data":{}}'), signature, '1700000000')).toBe(false);
    expect(gateway.verifyWebhook(body, signature, '1700000001')).toBe(false);
    expect(gateway.verifyWebhook(body, undefined, '1700000000')).toBe(false);
  });
});
