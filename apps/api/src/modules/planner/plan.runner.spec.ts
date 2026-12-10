import type { PrismaService, TenantTx } from '@/infra/prisma';
import type { CalendarReadService, CaptionService, PostsService } from '@/modules/calendar';
import type { IdeasService, ImageGenerationService } from '@/modules/studio';
import { PlanRunner } from './plan.runner';

const prefill = { kind: 'post', brief: 'A jar on a kitchen table', headline: null, design: null, format: 'portrait', productId: null };

function setup() {
  const items = [0, 1, 2].map((position) => ({ id: `i${position}`, workspaceId: 'w1', position, ideaId: 'd1', status: 'waiting' }));
  const plan = { id: 'p1', workspaceId: 'w1', brandId: 'b1', requestedByUserId: 'u1', createdAt: new Date(), items };
  const tx = {
    postPlan: { findUniqueOrThrow: jest.fn().mockResolvedValue(plan), update: jest.fn() },
    postPlanItem: { update: jest.fn() },
    membership: { findFirst: jest.fn().mockResolvedValue({ role: 'owner' }) },
  } as unknown as TenantTx;
  const prisma = { withTenant: (_w: string, work: (t: TenantTx) => unknown) => work(tx) } as unknown as PrismaService;
  const ideas = { postIdea: jest.fn().mockResolvedValue({ id: 'd1', title: 't', hook: 'h', prefill }), markDrafted: jest.fn() };
  const images = { create: jest.fn().mockResolvedValue({ id: 'g1' }), get: jest.fn() };
  const runner = new PlanRunner(
    prisma,
    ideas as unknown as IdeasService,
    images as unknown as ImageGenerationService,
    {} as CaptionService,
    {} as PostsService,
    {} as CalendarReadService,
  );
  return { runner, images };
}

describe('PlanRunner', () => {
  it('starts every picture in one step, each under its own key', async () => {
    const { runner, images } = setup();
    await runner.advance('p1', 'w1');
    expect(images.create.mock.calls.map((call) => call[2])).toEqual(['plan:i0', 'plan:i1', 'plan:i2']);
  });

  it('still starts the others when one fails', async () => {
    const { runner, images } = setup();
    images.create.mockRejectedValueOnce(new Error('boom'));
    await runner.advance('p1', 'w1');
    expect(images.create).toHaveBeenCalledTimes(3);
  });
});
