import type { IdeaBatch } from '@prisma/client';
import { IdeaBatchRunner } from './idea-batch.runner';

const A = '11111111-1111-4111-8111-111111111111';
const B = '22222222-2222-4222-8222-222222222222';

const offering = (id: string, name: string) => ({ id, kind: 'product', name, category: 'Footwear', description: null, price: null, imageUrls: [], status: 'active' });
const idea = (position: number, title: string, hook = `hook ${position}`) => ({
  position,
  title,
  hook,
  format: 'portrait',
  reason: { type: 'evergreen', label: 'Evergreen', signalId: null },
  brief: 'A brief long enough to be used',
  headline: null,
  design: null,
  shape: 'portrait',
  goal: null,
});

function batchOf(slots: { position: number; time: string; productId: string | null; choose?: boolean }[]): IdeaBatch {
  return {
    id: 'b1',
    workspaceId: 'w1',
    brandId: 'br1',
    day: new Date('2027-01-05T00:00:00Z'),
    kind: 'post',
    scope: 'plan:p1',
    productIds: [A, B],
    inputs: { slots },
    status: 'running',
    attempts: 1,
  } as unknown as IdeaBatch;
}

function setup(options: { ai: unknown[]; exclusions?: { title: string; hook: string }[]; offerings?: unknown[] }) {
  const saved: Record<string, unknown>[] = [];
  const tx = {
    dailyIdea: {
      findMany: jest.fn().mockResolvedValue(options.exclusions ?? []),
      deleteMany: jest.fn(),
      createMany: jest.fn(async ({ data }: { data: Record<string, unknown>[] }) => saved.push(...data)),
    },
    ideaBatch: { update: jest.fn() },
    membership: { findFirst: jest.fn().mockResolvedValue({ user: { locale: 'en' } }) },
  };
  const prisma = { withTenant: (_w: string, work: (t: unknown) => unknown) => work(tx) } as never;
  const ai = {
    writeDailyIdeas: jest
      .fn()
      .mockResolvedValueOnce({ ideas: options.ai, usage: { model: 'm', promptTokens: 1, completionTokens: 1, costUsd: null }, promptVersion: 'v' })
      .mockResolvedValue({ ideas: options.ai, usage: { model: 'm', promptTokens: 1, completionTokens: 1, costUsd: null }, promptVersion: 'v' }),
  };
  const memory = {
    ideaContext: jest.fn().mockResolvedValue({
      brandName: 'Urban monkey',
      contextText: 'context',
      category: null,
      market: 'IN',
      defaultLanguage: 'en',
      offerings: options.offerings ?? [offering(A, 'Sneakers'), offering(B, 'T-shirts')],
      competitors: [],
    }),
  };
  const trends = { trendsFor: jest.fn().mockResolvedValue([]) };
  const runner = new IdeaBatchRunner(prisma, ai as never, memory as never, trends as never);
  return { runner, ai, memory, tx, saved };
}

const slots = [
  { position: 1, time: '09:00', productId: A },
  { position: 2, time: '18:00', productId: B },
];

describe('IdeaBatchRunner: ideas for a plan, one per post', () => {
  it('asks the model for one idea per post, each about that post’s product', async () => {
    const { runner, ai } = setup({ ai: [idea(1, 'Sneakers for the first run'), idea(2, 'T-shirts for the evening')] });
    await runner.build(batchOf(slots));
    const input = (ai.writeDailyIdeas as jest.Mock).mock.calls[0][0];
    expect(input.slots.map((s: { offering: { name: string } | null }) => s.offering?.name)).toEqual(['Sneakers', 'T-shirts']);
  });

  it('saves each idea under its own post’s product, in post order', async () => {
    const { runner, saved } = setup({ ai: [idea(1, 'Sneakers for the first run'), idea(2, 'T-shirts for the evening')] });
    await runner.build(batchOf(slots));
    expect(saved.map((row) => [row.position, row.productId, row.title])).toEqual([
      [1, A, 'Sneakers for the first run'],
      [2, B, 'T-shirts for the evening'],
    ]);
  });

  it('gives a brand post no product when none was chosen', async () => {
    const { runner, saved, ai } = setup({ ai: [idea(1, 'About the brand itself')] });
    await runner.build(batchOf([{ position: 1, time: '09:00', productId: null }]));
    expect((ai.writeDailyIdeas as jest.Mock).mock.calls[0][0].slots[0].offering).toBeNull();
    expect(saved[0]!.productId).toBeNull();
  });

  it('does not accept two posts with the same title, and fails rather than saving a repeat', async () => {
    const { runner, saved, tx } = setup({ ai: [idea(1, 'Same title'), idea(2, 'Same title')] });
    await runner.build(batchOf(slots));
    expect(saved).toHaveLength(0);
    expect(tx.ideaBatch.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'failed' }) }));
  });

  it('tells the model the ideas already in this plan, so a new post does not repeat them', async () => {
    const { runner, ai } = setup({ ai: [idea(1, 'New angle one'), idea(2, 'New angle two')], exclusions: [{ title: 'Earlier idea', hook: 'Earlier hook' }] });
    await runner.build(batchOf(slots));
    const input = (ai.writeDailyIdeas as jest.Mock).mock.calls[0][0];
    expect(input.recentTitles).toEqual(expect.arrayContaining(['Earlier idea', 'Earlier hook']));
  });
});

describe('IdeaBatchRunner: making one post’s idea again', () => {
  const slot = { position: 2, time: '18:00', productId: B };

  it('makes one idea for that post’s product, and returns it without writing anything else', async () => {
    const { runner, ai, tx } = setup({ ai: [idea(1, 'Fresh T-shirt angle')], exclusions: [{ title: 'Old one', hook: 'Old hook' }] });
    const row = await runner.draftPostIdea(batchOf(slots), slot, 3);
    const input = (ai.writeDailyIdeas as jest.Mock).mock.calls[0][0];
    expect(input.slots).toHaveLength(1);
    expect(input.slots[0].offering?.name).toBe('T-shirts');
    expect(row).toEqual(expect.objectContaining({ position: 3, productId: B, productName: 'T-shirts', title: 'Fresh T-shirt angle' }));
    expect(tx.dailyIdea.createMany).not.toHaveBeenCalled();
    expect(tx.dailyIdea.deleteMany).not.toHaveBeenCalled();
  });

  it('refuses a new idea that repeats one already in the plan', async () => {
    const { runner } = setup({ ai: [idea(1, 'Old one')], exclusions: [{ title: 'Old one', hook: 'x' }] });
    await expect(runner.draftPostIdea(batchOf(slots), slot, 3)).rejects.toThrow();
  });
});

describe('IdeaBatchRunner: the model chooses each post’s product', () => {
  const chooseSlots = [
    { position: 1, time: '09:00', productId: null, choose: true },
    { position: 2, time: '18:00', productId: null, choose: true },
  ];
  const chosen = (position: number, offeringId: string, title: string) => ({ ...idea(position, title), offeringId });

  it('gives the model the brand’s products to choose from, and the products the plan already uses', async () => {
    const { runner, ai } = setup({ ai: [chosen(1, A, 'Sneakers for the first run'), chosen(2, B, 'T-shirts for the evening')], exclusions: [] });
    await runner.build(batchOf(chooseSlots));
    const input = (ai.writeDailyIdeas as jest.Mock).mock.calls[0][0];
    expect(input.choices.map((c: { id: string }) => c.id)).toEqual([A, B]);
    expect(input.slots.every((slot: { choose?: boolean }) => slot.choose === true)).toBe(true);
    expect(input.avoidOfferingIds).toEqual([]);
  });

  it('saves each post with the product the model chose for it', async () => {
    const { runner, saved } = setup({ ai: [chosen(1, B, 'T-shirts for the morning'), chosen(2, A, 'Sneakers for the evening')] });
    await runner.build(batchOf(chooseSlots));
    expect(saved.map((row) => [row.position, row.productId])).toEqual([
      [1, B],
      [2, A],
    ]);
  });

  it('fails the batch when the model names a product that is not one of the brand’s', async () => {
    const { runner, saved, tx } = setup({ ai: [chosen(1, 'not-ours', 'Made up'), chosen(2, A, 'Sneakers for the evening')] });
    await runner.build(batchOf(chooseSlots));
    expect(saved).toHaveLength(0);
    expect(tx.ideaBatch.update).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ status: 'failed' }) }));
  });

  it('leaves a post as a brand post when the business has no products to choose from', async () => {
    const { runner, saved, ai, memory } = setup({ ai: [idea(1, 'About the brand'), idea(2, 'Also about the brand')], offerings: [] });
    await runner.build(batchOf(chooseSlots));
    expect((ai.writeDailyIdeas as jest.Mock).mock.calls[0][0].slots.every((slot: { choose?: boolean }) => !slot.choose)).toBe(true);
    expect(saved.every((row) => row.productId === null)).toBe(true);
    expect(memory.ideaContext).toHaveBeenCalled();
  });
});

