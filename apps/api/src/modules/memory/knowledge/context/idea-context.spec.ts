import { IdeaContextReader } from './idea-context';

const product = (id: string, name: string) => ({
  id,
  name,
  category: 'Care',
  description: null,
  priceMinor: 49900,
  currency: 'INR',
  availability: 'in_stock',
  imageUrls: [],
  attributes: null,
  status: 'verified',
});

const SELECTED = '0190c8a2-0000-7000-8000-00000000000a';
const OTHER = '0190c8a2-0000-7000-8000-00000000000b';

function reader(productRows: ReturnType<typeof product>[]) {
  const tx = {
    brandProduct: { findMany: jest.fn().mockResolvedValue(productRows) },
    brandService: { findMany: jest.fn().mockResolvedValue([]) },
    brandCompetitor: { findMany: jest.fn().mockResolvedValue([]) },
    brandStrategy: { findFirst: jest.fn().mockResolvedValue(null) },
  };
  const prisma = { withTenant: jest.fn(async (_w: string, work: (t: unknown) => unknown) => work(tx)) };
  const profiles = { read: jest.fn().mockResolvedValue({ brand: { name: 'Bloom' }, sections: [] }) };
  const contexts = { build: jest.fn().mockResolvedValue({ text: 'context' }) };
  const instance = new IdeaContextReader(prisma as never, profiles as never, contexts as never);
  return { instance, contexts, prisma };
}

describe('IdeaContextReader.read with a product selection', () => {
  it('offers only the chosen products to the ideas', async () => {
    const { instance } = reader([product(SELECTED, 'Shilajit 20g'), product(OTHER, 'Hair oil')]);
    const context = await instance.read('w1', 'b1', { productIds: [SELECTED] });
    expect(context.offerings.map((o) => o.id)).toEqual([SELECTED]);
  });

  it('names the chosen products in the retrieval objective, and no others', async () => {
    const { instance, contexts } = reader([product(SELECTED, 'Shilajit 20g'), product(OTHER, 'Hair oil')]);
    await instance.read('w1', 'b1', { productIds: [SELECTED] });
    const objective = (contexts.build as jest.Mock).mock.calls[0][2].objective as string;
    expect(objective).toContain('Shilajit 20g');
    expect(objective).not.toContain('Hair oil');
  });

  it('keeps every product when no selection is made', async () => {
    const { instance, contexts } = reader([product(SELECTED, 'Shilajit 20g'), product(OTHER, 'Hair oil')]);
    const context = await instance.read('w1', 'b1');
    expect(context.offerings).toHaveLength(2);
    expect((contexts.build as jest.Mock).mock.calls[0][2].objective).not.toContain('Only these');
  });
});
