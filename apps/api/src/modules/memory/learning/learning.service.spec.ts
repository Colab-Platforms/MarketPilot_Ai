import type { PrismaService, TenantTx } from '@/infra/prisma';
import type { EmbeddingService } from '../knowledge/embedding.service';
import type { ExampleIndex } from '../knowledge/examples/example-index';
import { LearningService } from './learning.service';

const generated = 'Fresh kaju katli made every morning in our Pune kitchen, packed the same day for you. 🎉✨';

function setup(events: { subjectId: string; actorUserId: string; payload: unknown }[] = []) {
  const tx = {
    memoryEvent: { create: jest.fn(), findMany: jest.fn().mockResolvedValue(events) },
    memoryPreference: {
      findMany: jest.fn().mockResolvedValue([]),
      findFirst: jest.fn().mockResolvedValue(null),
      createMany: jest.fn(),
      update: jest.fn(),
    },
  };
  const prisma = { withTenant: (_w: string, work: (t: TenantTx) => unknown) => work(tx as unknown as TenantTx) } as unknown as PrismaService;
  const examples = { remember: jest.fn().mockResolvedValue(true), forget: jest.fn() };
  const embeddings = { indexBrand: jest.fn().mockResolvedValue(undefined) };
  const service = new LearningService(
    prisma,
    examples as unknown as ExampleIndex,
    embeddings as unknown as EmbeddingService,
  );
  return { service, tx, examples, embeddings };
}

const review = (subjectId: string, signals: string[]) => ({
  subjectId,
  actorUserId: 'u1',
  payload: { kind: 'caption', decision: 'edited', signals },
});

describe('LearningService.recordContentReview', () => {
  it('records an edit with its signals and keeps the final text as an example', async () => {
    const { service, tx, examples, embeddings } = setup();
    await service.recordContentReview('w1', 'b1', 'u1', {
      kind: 'caption',
      subjectId: 'p1',
      generated,
      final: 'Fresh kaju katli, made daily.',
      decision: 'approved',
    });
    expect(tx.memoryEvent.create.mock.calls[0][0].data).toMatchObject({
      type: 'content.reviewed',
      subjectId: 'p1',
      payload: { kind: 'caption', decision: 'edited', signals: ['shortened', 'removed_emoji'] },
    });
    expect(examples.remember).toHaveBeenCalledWith(tx, 'w1', 'b1', {
      kind: 'caption',
      subjectId: 'p1',
      title: 'caption',
      text: 'Fresh kaju katli, made daily.',
    });
    expect(embeddings.indexBrand).toHaveBeenCalledWith('w1', 'b1');
  });

  it('treats unchanged text as a plain approval', async () => {
    const { service, tx } = setup();
    await service.recordContentReview('w1', 'b1', 'u1', { kind: 'caption', subjectId: 'p1', generated, final: null, decision: 'approved' });
    expect(tx.memoryEvent.create.mock.calls[0][0].data.payload).toMatchObject({ decision: 'approved', signals: [], final: generated });
  });

  it('removes the example when the owner rejects the text', async () => {
    const { service, examples, embeddings } = setup();
    await service.recordContentReview('w1', 'b1', 'u1', {
      kind: 'caption',
      subjectId: 'p1',
      generated,
      final: 'ignored',
      decision: 'rejected',
      reason: 'Wrong offer',
    });
    expect(examples.forget).toHaveBeenCalledWith(expect.anything(), 'b1', 'caption', 'p1');
    expect(examples.remember).not.toHaveBeenCalled();
    expect(embeddings.indexBrand).not.toHaveBeenCalled();
  });

  it('learns a preference once the evidence is there, counting each caption once', async () => {
    const { service, tx } = setup([
      review('p3', ['shortened']),
      review('p2', ['shortened']),
      review('p2', []),
      review('p1', ['shortened']),
    ]);
    await service.recordContentReview('w1', 'b1', 'u1', { kind: 'caption', subjectId: 'p3', generated, final: null, decision: 'approved' });
    expect(tx.memoryPreference.createMany).toHaveBeenCalledWith({
      data: [
        expect.objectContaining({
          key: 'text.caption.shortened',
          sourceType: 'feedback',
          status: 'candidate',
          confidence: 1,
          evidence: { supporting: 3, window: 3 },
        }),
      ],
      skipDuplicates: true,
    });
  });
});

describe('LearningService.keep and remove', () => {
  it('refuses a preference that is not a live learned one', async () => {
    const { service, tx } = setup();
    await expect(service.remove('w1', 'b1', 'u1', 'x1')).rejects.toMatchObject({ status: 404 });
    expect(tx.memoryPreference.update).not.toHaveBeenCalled();
  });

  it('marks a kept preference verified and records the decision', async () => {
    const { service, tx } = setup();
    tx.memoryPreference.findFirst.mockResolvedValue({ id: 'x1', key: 'image.too_busy' });
    await service.keep('w1', 'b1', 'u1', 'x1');
    expect(tx.memoryPreference.update).toHaveBeenCalledWith({
      where: { id: 'x1' },
      data: expect.objectContaining({ status: 'verified', verifiedByUserId: 'u1' }),
    });
    expect(tx.memoryEvent.create.mock.calls[0][0].data).toMatchObject({ type: 'preference.kept', payload: { key: 'image.too_busy' } });
  });
});
