import type { PostPlanItem } from '@prisma/client';
import { ImagePlanHandler } from './image-plan.handler';
import type { PlanStepContext } from '../plan-format.registry';

const actor = { workspaceId: 'w1', userId: 'u1', role: 'owner' } as PlanStepContext['actor'];

function item(day: string, time: string): PostPlanItem {
  return { id: 'i1', workspaceId: 'w1', planId: 'p1', position: 0, day, time, ideaId: 'd1', format: 'image', productId: null, platforms: ['instagram'], status: 'waiting', generationId: null, postId: null, message: null, createdAt: new Date() } as PostPlanItem;
}

function setup() {
  const images = { create: jest.fn() };
  const ideas = { markDrafted: jest.fn() };
  const handler = new ImagePlanHandler(ideas as never, images as never, {} as never, {} as never);
  return { handler, images };
}

function context(overrides: Partial<PlanStepContext>): PlanStepContext {
  return { actor, plan: {} as PlanStepContext['plan'], item: item('2027-01-04', '09:00'), platforms: ['instagram'], timeZone: 'UTC', ...overrides };
}

describe('ImagePlanHandler: posting times that have passed', () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date('2027-01-04T09:30:00Z') }));
  afterEach(() => jest.useRealTimers());

  it('does not make a picture for a posting time that has already passed', async () => {
    const { handler, images } = setup();
    const patch = await handler.start(context({ item: item('2027-01-04', '09:00') }));
    expect(images.create).not.toHaveBeenCalled();
    expect(patch).toEqual({ status: 'failed', message: expect.stringContaining('passed') });
  });
});
