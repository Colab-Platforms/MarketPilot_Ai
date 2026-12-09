import type { PostTarget } from '@prisma/client';
import type { PrismaService } from '@/infra/prisma';
import type { TokenCipher } from '../meta';
import type { FacebookPublisher } from './facebook.publisher';
import type { InstagramPublisher } from './instagram.publisher';
import { MetaApiError } from './meta-publish.api';
import { PublishService } from './publish.service';
import type { PublishOutcome } from './publish.types';

const NOW = new Date('2026-12-10T10:00:00Z');

function setup(options: { approved?: boolean; scheduledAt?: Date; connected?: boolean; attempts?: number } = {}) {
  const { approved = true, scheduledAt = NOW, connected = true, attempts = 1 } = options;
  const target = {
    id: 't1',
    workspaceId: 'w1',
    postId: 'p1',
    platform: 'instagram',
    captionOverride: null,
    containerId: null,
    attempts,
    post: {
      brandId: 'b1',
      version: 2,
      approval: approved ? 'approved' : 'pending',
      approvedVersion: approved ? 2 : null,
      scheduledAt,
      format: 'image',
      caption: 'Hi',
      hashtags: [],
      linkUrl: null,
      firstComment: null,
      media: [{ asset: { kind: 'image', url: 'https://cdn.example/a.jpg' } }],
    },
  };
  const tx = {
    postTarget: { findUniqueOrThrow: jest.fn(async () => target), update: jest.fn(async (_args: unknown) => undefined) },
    postEvent: { create: jest.fn(async (_args: unknown) => undefined) },
    socialConnection: {
      findFirst: jest.fn(async () => (connected ? { id: 'c1', externalId: 'ig1', encryptedToken: 'enc' } : null)),
      update: jest.fn(async (_args: unknown) => undefined),
    },
  };
  const prisma = { withTenant: async (_: string, work: (t: typeof tx) => unknown) => work(tx) } as unknown as PrismaService;
  const publish = jest.fn<Promise<PublishOutcome>, []>();
  const instagram = { publish } as unknown as InstagramPublisher;
  const service = new PublishService(prisma, { decrypt: () => 'tok' } as unknown as TokenCipher, {} as FacebookPublisher, instagram);
  const written = () => tx.postTarget.update.mock.calls[0]?.[0] as unknown as { data: Record<string, unknown> };
  return { service, tx, publish, written, claimed: { id: 't1', workspaceId: 'w1' } as PostTarget };
}

describe('PublishService', () => {
  beforeEach(() => {
    jest.useFakeTimers().setSystemTime(NOW);
  });
  afterEach(() => jest.useRealTimers());

  it('publishes an approved post and records the platform ids', async () => {
    const { service, publish, written, claimed, tx } = setup();
    publish.mockResolvedValue({ state: 'published', platformPostId: 'm1', permalink: 'https://instagram.com/p/x' });
    await service.run(claimed);
    expect(written().data).toMatchObject({ status: 'published', platformPostId: 'm1', permalink: 'https://instagram.com/p/x' });
    expect(tx.postEvent.create).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ type: 'published', version: 2 }) }));
  });

  it('never posts a post that was not approved at its current version', async () => {
    const { service, publish, written, claimed } = setup({ approved: false });
    await service.run(claimed);
    expect(publish).not.toHaveBeenCalled();
    expect(written().data).toMatchObject({ status: 'missed' });
  });

  it('marks a post that is more than two hours late as missed', async () => {
    const { service, publish, written, claimed } = setup({ scheduledAt: new Date(NOW.getTime() - 3 * 3_600_000) });
    await service.run(claimed);
    expect(publish).not.toHaveBeenCalled();
    expect(written().data).toMatchObject({ status: 'missed' });
  });

  it('fails with a clear message when the account is not connected', async () => {
    const { service, publish, written, claimed } = setup({ connected: false });
    await service.run(claimed);
    expect(publish).not.toHaveBeenCalled();
    expect(written().data).toMatchObject({ status: 'failed', errorCode: 'not_connected' });
  });

  it('does not use up an attempt while Meta is still processing', async () => {
    const { service, publish, written, claimed } = setup();
    publish.mockResolvedValue({ state: 'pending', containerId: 'c9', retryInMs: 30_000 });
    await service.run(claimed);
    expect(written().data).toMatchObject({ status: 'retry_wait', containerId: 'c9', attempts: { decrement: 1 } });
    expect(written().data.dueAt).toEqual(new Date(NOW.getTime() + 30_000));
  });

  it('retries a transient failure later, then gives up after the last attempt', async () => {
    const first = setup({ attempts: 1 });
    first.publish.mockRejectedValue(new MetaApiError('busy', 'transient', 4));
    await first.service.run(first.claimed);
    expect(first.written().data).toMatchObject({ status: 'retry_wait' });

    const last = setup({ attempts: 3 });
    last.publish.mockRejectedValue(new MetaApiError('busy', 'transient', 4));
    await last.service.run(last.claimed);
    expect(last.written().data).toMatchObject({ status: 'failed' });
  });

  it('fails, and does not retry, when it cannot tell whether the post went out', async () => {
    const { service, publish, written, claimed } = setup();
    publish.mockRejectedValue(new MetaApiError('timeout', 'unknown'));
    await service.run(claimed);
    expect(written().data).toMatchObject({ status: 'failed', errorCode: 'unknown' });
    expect(String(written().data.errorMessage)).toContain('Check your Page');
  });

  it('marks the connection expired when Meta rejects the token', async () => {
    const { service, publish, written, claimed, tx } = setup();
    publish.mockRejectedValue(new MetaApiError('bad token', 'auth', 190));
    await service.run(claimed);
    expect(tx.socialConnection.update).toHaveBeenCalledWith({ where: { id: 'c1' }, data: { status: 'expired' } });
    expect(written().data).toMatchObject({ status: 'failed', errorCode: 'auth' });
  });
});
