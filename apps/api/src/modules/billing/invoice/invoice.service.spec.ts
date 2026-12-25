import type { PaymentOrder } from '@prisma/client';
import { InvoiceService } from './invoice.service';

const order = {
  id: 'order-1',
  workspaceId: 'workspace-1',
  purpose: 'plan',
  planCode: 'starter',
  basePaise: 149_900,
  gstPaise: 26_982,
  totalPaise: 176_882,
  gatewayOrderId: 'mp_order_1',
} as PaymentOrder;

const NOW = new Date('2026-12-24T10:00:00Z');

function setup(env: string, details: object | null) {
  const tx = {
    billingDetails: { findUnique: jest.fn().mockResolvedValue(details) },
    $queryRaw: jest.fn().mockResolvedValue([{ last_number: 7 }]),
    invoice: { create: jest.fn(({ data }) => Promise.resolve(data)) },
  };
  const config = { get: (key: string) => (key === 'CASHFREE_ENV' ? env : 'help@example.com') };
  const service = new InvoiceService({} as never, config as never);
  const issue = () => service.issue(tx as never, { order, buyer: { name: 'Asha', email: 'asha@example.com' }, period: null }, NOW);
  return { issue };
}

describe('InvoiceService.issue', () => {
  it('bills the payer in the seller state when no details are saved', async () => {
    const invoice = await setup('production', null).issue();
    expect(invoice).toMatchObject({
      number: 'INV-2026-0007',
      isTest: false,
      placeOfSupply: '27',
      cgstPaise: 13_491,
      sgstPaise: 13_491,
      igstPaise: 0,
      gstPercent: 18,
      buyer: { name: 'Asha', gstin: '', addressLines: [] },
    });
  });

  it('charges integrated tax to another state and keeps test payments in their own series', async () => {
    const details = {
      legalName: 'Acme Pvt Ltd',
      gstin: '29ABCDE1234F1Z5',
      addressLine: '12 MG Road',
      city: 'Bengaluru',
      pincode: '560001',
      stateCode: '29',
    };
    const invoice = await setup('sandbox', details).issue();
    expect(invoice).toMatchObject({ number: 'TEST-2026-0007', isTest: true, igstPaise: 26_982, cgstPaise: 0 });
  });
});
