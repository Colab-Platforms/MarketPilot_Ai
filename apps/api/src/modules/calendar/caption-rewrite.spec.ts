import { ErrorCode, rewriteCaptionSchema } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { LlmError } from '@/modules/ai';
import { CaptionService } from './caption.service';

jest.mock('./caption-subject', () => ({
  captionSubject: jest.fn(async () => ({ format: 'portrait', media: ['a cap on a wall'], imageUrls: [], productIds: ['prod-1'] })),
}));

const WORKSPACE = 'w1';
const BRAND = 'b1';
const REQUEST = '6f1c2a4e-9b7d-4c1e-8a2f-3d5e7b9c1a20';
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
const usage = { model: 'anthropic/claude-sonnet-5.5', promptTokens: 13_000, completionTokens: 400, costUsd: 0.031 };

interface Overrides {
  post?: unknown;
  ai?: boolean;
  writeCaptions?: jest.Mock;
  redisCount?: number;
  assertAiCaptions?: jest.Mock;
  assertCanSpend?: jest.Mock;
}

function setup(overrides: Overrides = {}) {
  const tx = {
    post: { findFirst: jest.fn(async () => (overrides.post === undefined ? plannerPost : overrides.post)), updateMany: jest.fn(), update: jest.fn() },
  };
  const prisma = { withTenant: (_w: string, work: (t: unknown) => unknown) => work(tx) };
  const profiles = { brandIdOf: jest.fn(async () => BRAND) };
  const memory = { buildContext: jest.fn(async () => ({ text: 'brand context', facts: [] })) };
  const writeCaptions =
    overrides.writeCaptions ?? jest.fn(async () => ({ options: [{ caption: 'New caption', hashtags: ['new'] }], usage }));
  const ai = { available: overrides.ai ?? true, writeCaptions };
  const redis = { status: 'ready', incr: jest.fn(async () => overrides.redisCount ?? 1), expire: jest.fn() };
  const entitlements = { assertAiCaptions: overrides.assertAiCaptions ?? jest.fn(async () => undefined) };
  const credits = {
    assertCanSpend: overrides.assertCanSpend ?? jest.fn(async () => undefined),
    meter: jest.fn(async (_input: { key: string }) => undefined),
  };
  const service = new CaptionService(
    prisma as never,
    profiles as never,
    memory as never,
    ai as never,
    entitlements as never,
    credits as never,
    redis as never,
  );
  return { service, tx, memory, writeCaptions, redis, entitlements, credits };
}

const body = (overrides: Partial<{ version: number; instruction: string; requestId: string }> = {}) => ({
  version: 3,
  instruction: 'Make it shorter',
  requestId: REQUEST,
  ...overrides,
});
const rewrite = (service: CaptionService, input = body(), postId = 'p1') => service.rewrite(actor, postId, input);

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
    await rewrite(service, body({ instruction: 'Add a line about the new collection' }));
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

  it('refuses a post that is not from Plan my week, without calling the model or charging', async () => {
    const { service, writeCaptions, credits } = setup({ post: { ...plannerPost, source: 'manual' } });
    await expect(rewrite(service)).rejects.toMatchObject({ code: ErrorCode.Conflict, status: 409 });
    expect(writeCaptions).not.toHaveBeenCalled();
    expect(credits.meter).not.toHaveBeenCalled();
  });

  it('refuses a stale version, so a preview is never applied to a caption that has changed', async () => {
    const { service, writeCaptions, credits } = setup();
    await expect(rewrite(service, body({ version: 2 }))).rejects.toMatchObject({ code: ErrorCode.Conflict, status: 409 });
    expect(writeCaptions).not.toHaveBeenCalled();
    expect(credits.meter).not.toHaveBeenCalled();
  });

  it('a rewrite made with the version the post has after an edit succeeds, and an older version is refused', async () => {
    const edited = { ...plannerPost, version: 2 };
    const { service, writeCaptions } = setup({ post: edited });
    await expect(rewrite(service, body({ version: 1 }))).rejects.toMatchObject({ code: ErrorCode.Conflict });
    expect(writeCaptions).not.toHaveBeenCalled();
    await expect(rewrite(service, body({ version: 2 }))).resolves.toEqual({ caption: 'New caption', hashtags: ['new'] });
  });

  it('refuses a post that is already scheduled or published, without calling the model or charging', async () => {
    const { service, writeCaptions, credits } = setup({ post: { ...plannerPost, targets: [{ platform: 'instagram', status: 'published' }] } });
    await expect(rewrite(service)).rejects.toBeInstanceOf(DomainError);
    expect(writeCaptions).not.toHaveBeenCalled();
    expect(credits.meter).not.toHaveBeenCalled();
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

describe('CaptionService.rewrite: plan and credits, as for caption suggestions', () => {
  it('checks that the plan includes AI captions and that credits are left, for the workspace', async () => {
    const { service, entitlements, credits } = setup();
    await rewrite(service);
    expect(entitlements.assertAiCaptions).toHaveBeenCalledWith(WORKSPACE);
    expect(credits.assertCanSpend).toHaveBeenCalledWith(WORKSPACE);
  });

  it('is denied on a plan without AI captions, before any model call or charge', async () => {
    const denied = new DomainError(ErrorCode.Forbidden, 'AI captions are on the Starter and Growth plans. Upgrade to use them', 403);
    const { service, writeCaptions, credits } = setup({ assertAiCaptions: jest.fn(async () => { throw denied; }) });
    await expect(rewrite(service)).rejects.toMatchObject({ status: 403 });
    expect(writeCaptions).not.toHaveBeenCalled();
    expect(credits.meter).not.toHaveBeenCalled();
  });

  it('is refused when out of credits, before any model call or charge', async () => {
    const out = new DomainError(ErrorCode.InsufficientCredits, 'You are out of credits', 402);
    const { service, writeCaptions, credits } = setup({ assertCanSpend: jest.fn(async () => { throw out; }) });
    await expect(rewrite(service)).rejects.toMatchObject({ status: 402 });
    expect(writeCaptions).not.toHaveBeenCalled();
    expect(credits.meter).not.toHaveBeenCalled();
  });

  it('charges the call once, as a caption, at the cost the model reported', async () => {
    const { service, credits } = setup();
    await rewrite(service);
    expect(credits.meter).toHaveBeenCalledTimes(1);
    expect(credits.meter).toHaveBeenCalledWith({
      workspaceId: WORKSPACE,
      feature: 'caption',
      costUsd: usage.costUsd,
      key: `caption-rewrite:${REQUEST}`,
    });
  });

  it('a retry of the same request carries the same charge key, so it is charged once', async () => {
    const { service, credits } = setup();
    await rewrite(service);
    await rewrite(service);
    const keys = credits.meter.mock.calls.map(([input]) => input.key);
    expect(keys).toEqual([`caption-rewrite:${REQUEST}`, `caption-rewrite:${REQUEST}`]);
  });

  it('a new request, such as Try again, is charged under its own key', async () => {
    const { service, credits } = setup();
    await rewrite(service);
    await rewrite(service, body({ requestId: '0c9d8e7f-1a2b-4c3d-9e8f-7a6b5c4d3e2f' }));
    const keys = credits.meter.mock.calls.map(([input]) => input.key);
    expect(new Set(keys).size).toBe(2);
  });

  it('a failed model call is not charged', async () => {
    const { service, credits } = setup({ writeCaptions: jest.fn(async () => { throw new LlmError('timeout', 'slow'); }) });
    await expect(rewrite(service)).rejects.toMatchObject({ status: 503 });
    expect(credits.meter).not.toHaveBeenCalled();
  });

  it('an empty answer from the model is not charged', async () => {
    const { service, credits } = setup({ writeCaptions: jest.fn(async () => ({ options: [], usage })) });
    await expect(rewrite(service)).rejects.toMatchObject({ status: 503 });
    expect(credits.meter).not.toHaveBeenCalled();
  });
});

describe('rewriteCaptionSchema: what the owner may ask for', () => {
  it('needs an instruction, a version and a request id', () => {
    expect(rewriteCaptionSchema.safeParse({ version: 1, instruction: 'Shorter', requestId: REQUEST }).success).toBe(true);
    expect(rewriteCaptionSchema.safeParse({ version: 1, instruction: '   ', requestId: REQUEST }).success).toBe(false);
    expect(rewriteCaptionSchema.safeParse({ instruction: 'Shorter', requestId: REQUEST }).success).toBe(false);
    expect(rewriteCaptionSchema.safeParse({ version: 1, instruction: 'Shorter' }).success).toBe(false);
  });

  it('refuses a request id that is not a UUID', () => {
    expect(rewriteCaptionSchema.safeParse({ version: 1, instruction: 'Shorter', requestId: 'abc' }).success).toBe(false);
  });

  it('refuses an instruction longer than 300 characters', () => {
    expect(rewriteCaptionSchema.safeParse({ version: 1, instruction: 'x'.repeat(301), requestId: REQUEST }).success).toBe(false);
  });

  it('refuses fields it does not know about', () => {
    expect(rewriteCaptionSchema.safeParse({ version: 1, instruction: 'Shorter', requestId: REQUEST, caption: 'sneaky' }).success).toBe(false);
  });
});
