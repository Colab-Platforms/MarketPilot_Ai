import type { Lead } from '@marketpilot/contracts';
import type { TenantTx } from '@/infra/prisma';
import { saveLeads } from './lead-store';

const owner = { workspaceId: 'w', brandId: 'b', searchId: 's2' };

const lead = (id: string, over: Partial<Lead> = {}): Lead => ({
  id,
  companyName: `Shop ${id}`,
  contactName: null,
  email: null,
  phone: '022 1',
  website: null,
  location: 'Mumbai',
  leadType: 'Retail Shop',
  industry: null,
  sourceUrl: null,
  score: 70,
  status: 'new',
  foundAt: '2026-12-01T00:00:00.000Z',
  ...over,
});

function fakeTx(held: Record<string, unknown>[]) {
  const created: Record<string, unknown>[] = [];
  const updated: { where: unknown; data: Record<string, unknown> }[] = [];
  const tx = {
    lead: {
      findMany: async () => held,
      createMany: async ({ data }: { data: Record<string, unknown>[] }) => void created.push(...data),
      update: async (args: { where: unknown; data: Record<string, unknown> }) => void updated.push(args),
    },
  } as unknown as TenantTx;
  return { tx, created, updated };
}

describe('saveLeads', () => {
  it('adds only leads it does not hold and files them under the current search', async () => {
    const { tx, created, updated } = fakeTx([{ ...lead('1'), leadId: '1', foundAt: new Date('2026-12-01'), status: 'contacted' }]);
    await saveLeads(tx, owner, [lead('1'), lead('2')]);
    expect(created).toHaveLength(1);
    expect(created[0]).toMatchObject({ leadId: '2', searchId: 's2', brandId: 'b', workspaceId: 'w' });
    expect(updated).toHaveLength(0);
  });

  it('refreshes changed details without touching the owner status', async () => {
    const { tx, created, updated } = fakeTx([{ ...lead('1'), leadId: '1', foundAt: new Date('2026-12-01'), status: 'won' }]);
    await saveLeads(tx, owner, [lead('1', { phone: '022 2' })]);
    expect(created).toHaveLength(0);
    expect(updated).toHaveLength(1);
    expect(updated[0]?.data).toMatchObject({ phone: '022 2' });
    expect(updated[0]?.data).not.toHaveProperty('status');
  });
});
