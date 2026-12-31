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

describe('ImagePlanHandler: carousels', () => {
  beforeEach(() => jest.useFakeTimers({ now: new Date('2027-01-01T00:00:00Z') }));
  afterEach(() => jest.useRealTimers());

  it('posts every slide of a carousel, in order, as one post', async () => {
    const images = { get: jest.fn(async () => ({ status: 'succeeded', slides: 3, images: [1, 2, 3].map((n) => ({ assetId: `a${n}` })) })) };
    const ideas = { postIdea: jest.fn(async () => ({ id: 'd1', title: 'Read the label', hook: 'Before you buy', reason: '' })) };
    const captions = { suggest: jest.fn(async () => ({ options: [{ caption: 'Swipe', hashtags: [] }] })) };
    const posts = { create: jest.fn(async () => ({ id: 'post1' })) };
    const handler = new ImagePlanHandler(ideas as never, images as never, captions as never, posts as never);
    const ids = [1, 2, 3].map((n) => `0193a000-0000-7000-8000-00000000000${n}`);
    images.get.mockResolvedValue({ status: 'succeeded', slides: 3, images: ids.map((assetId) => ({ assetId })) } as never);

    await handler.complete(context({ plan: { id: '0193a000-0000-7000-8000-00000000000a' } as PlanStepContext['plan'] }));

    expect(captions.suggest).toHaveBeenCalledWith(actor, expect.objectContaining({ assetIds: ids }));
    expect(posts.create).toHaveBeenCalledWith(actor, expect.objectContaining({ assetIds: ids }), expect.any(String), expect.anything());
  });
});
