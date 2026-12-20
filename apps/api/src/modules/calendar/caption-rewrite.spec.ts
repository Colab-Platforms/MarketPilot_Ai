import { ErrorCode, rewriteCaptionSchema } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { LlmError } from '@/modules/ai';
import { CaptionService } from './caption.service';

jest.mock('./caption-subject', () => ({
  captionSubject: jest.fn(async () => ({ format: 'portrait', media: ['a cap on a wall'], imageUrls: [], productIds: ['prod-1'] })),
}));

const WORKSPACE = 'w1';
const BRAND = 'b1';
const actor = { workspaceId: WORKSPACE, userId: 'u1', role: 'owner' } as never;
const plannerPost = {
  id: 'p1',
  workspaceId: WORKSPACE,
  brandId: BRAND,
  source: 'planner',
  version: 3,
  caption: 'Old caption',
  hashtags: ['old'],
  deletedAt: null,
  media: [{ assetId: 'a1' }],
  targets: [{ platform: 'instagram', status: 'pending' }],
};

function setup(overrides: { post?: unknown; ai?: boolean; writeCaptions?: jest.Mock; redisCount?: number } = {}) {
  const tx = {
    post: { findFirst: jest.fn(async () => (overrides.post === undefined ? plannerPost : overrides.post)), updateMany: jest.fn(), update: jest.fn() },
  };
  const prisma = { withTenant: (_w: string, work: (t: unknown) => unknown) => work(tx) };
  const profiles = { brandIdOf: jest.fn(async () => BRAND) };
  const memory = { buildContext: jest.fn(async () => ({ text: 'brand context', facts: [] })) };
  const writeCaptions = overrides.writeCaptions ?? jest.fn(async () => ({ options: [{ caption: 'New caption', hashtags: ['new'] }] }));
  const ai = { available: overrides.ai ?? true, writeCaptions };
  const redis = { status: 'ready', incr: jest.fn(async () => overrides.redisCount ?? 1), expire: jest.fn() };
  const service = new CaptionService(prisma as never, profiles as never, memory as never, ai as never, redis as never);
  return { service, tx, memory, writeCaptions, redis };
}

const rewrite = (service: CaptionService, body = { version: 3, instruction: 'Make it shorter' }, postId = 'p1') =>
  service.rewrite(actor, postId, body);

describe('CaptionService.rewrite: a preview of a planner post’s caption', () => {
  it('returns a rewritten caption, and writes nothing to the post', async () => {
    const { service, tx } = setup();
    const preview = await rewrite(service);
    expect(preview).toEqual({ caption: 'New caption', hashtags: ['new'] });
    expect(tx.post.updateMany).not.toHaveBeenCalled();
    expect(tx.post.update).not.toHaveBeenCalled();
  });

  it('gives the model the current caption and the owner’s instruction', async () => {
    const { service, writeCaptions } = setup();
    await rewrite(service, { version: 3, instruction: 'Add a line about the new collection' });
    const input = writeCaptions.mock.calls[0]![0];
    expect(input.current).toEqual({ caption: 'Old caption', hashtags: ['old'] });
    expect(input.note).toBe('Add a line about the new collection');
    expect(input.platforms).toEqual(['instagram']);
  });

  it('uses the product the post is about, when it has one', async () => {
    const { service, memory } = setup();
    await rewrite(service);
    expect(memory.buildContext).toHaveBeenCalledWith(WORKSPACE, BRAND, expect.objectContaining({ productIds: ['prod-1'] }));
  });

  it('refuses a post that is not from Plan my week, without calling the model', async () => {
    const { service, writeCaptions } = setup({ post: { ...plannerPost, source: 'manual' } });
    await expect(rewrite(service)).rejects.toMatchObject({ code: ErrorCode.Conflict, status: 409 });
    expect(writeCaptions).not.toHaveBeenCalled();
  });

  it('refuses a stale version, so a preview is never applied to a caption that has changed', async () => {
    const { service, writeCaptions } = setup();
    await expect(rewrite(service, { version: 2, instruction: 'Make it shorter' })).rejects.toMatchObject({ code: ErrorCode.Conflict, status: 409 });
    expect(writeCaptions).not.toHaveBeenCalled();
  });

  it('a rewrite made with the version the post has after an edit succeeds, and an older version is refused', async () => {
    const edited = { ...plannerPost, version: 2 };
    const { service, writeCaptions } = setup({ post: edited });
    await expect(rewrite(service, { version: 1, instruction: 'Shorter' })).rejects.toMatchObject({ code: ErrorCode.Conflict });
    expect(writeCaptions).not.toHaveBeenCalled();
    await expect(rewrite(service, { version: 2, instruction: 'Shorter' })).resolves.toEqual({ caption: 'New caption', hashtags: ['new'] });
  });

  it('refuses a post that is already scheduled or published, without calling the model', async () => {
    const { service, writeCaptions } = setup({ post: { ...plannerPost, targets: [{ platform: 'instagram', status: 'published' }] } });
    await expect(rewrite(service)).rejects.toBeInstanceOf(DomainError);
    expect(writeCaptions).not.toHaveBeenCalled();
  });

  it('looks the post up only inside this workspace and brand', async () => {
    const { service, tx } = setup();
    await rewrite(service);
    expect(tx.post.findFirst).toHaveBeenCalledWith(expect.objectContaining({ where: expect.objectContaining({ id: 'p1', workspaceId: WORKSPACE, brandId: BRAND, deletedAt: null }) }));
  });

  it('a post in another workspace or brand is not found', async () => {
    const { service, writeCaptions } = setup({ post: null });
    await expect(rewrite(service)).rejects.toMatchObject({ code: ErrorCode.NotFound, status: 404 });
    expect(writeCaptions).not.toHaveBeenCalled();
  });

  it('is limited by the same hourly workspace limit as caption suggestions', async () => {
    const { service, writeCaptions } = setup({ redisCount: 31 });
    await expect(rewrite(service)).rejects.toMatchObject({ code: ErrorCode.RateLimited, status: 429 });
    expect(writeCaptions).not.toHaveBeenCalled();
  });

  it('reports unavailable when AI is off', async () => {
    const { service } = setup({ ai: false });
    await expect(rewrite(service)).rejects.toMatchObject({ status: 503 });
  });

  it('reports unavailable when the model call fails, and writes nothing', async () => {
    const { service, tx } = setup({ writeCaptions: jest.fn(async () => { throw new LlmError('timeout', 'slow'); }) });
    await expect(rewrite(service)).rejects.toMatchObject({ status: 503 });
    expect(tx.post.updateMany).not.toHaveBeenCalled();
  });
});

describe('rewriteCaptionSchema: what the owner may ask for', () => {
  it('needs an instruction and a version', () => {
    expect(rewriteCaptionSchema.safeParse({ version: 1, instruction: 'Shorter' }).success).toBe(true);
    expect(rewriteCaptionSchema.safeParse({ version: 1, instruction: '   ' }).success).toBe(false);
    expect(rewriteCaptionSchema.safeParse({ instruction: 'Shorter' }).success).toBe(false);
  });

  it('refuses an instruction longer than 300 characters', () => {
    expect(rewriteCaptionSchema.safeParse({ version: 1, instruction: 'x'.repeat(301) }).success).toBe(false);
  });

  it('refuses fields it does not know about', () => {
    expect(rewriteCaptionSchema.safeParse({ version: 1, instruction: 'Shorter', caption: 'sneaky' }).success).toBe(false);
  });
});
