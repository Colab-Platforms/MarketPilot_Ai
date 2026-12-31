import type { PrismaService, TenantTx } from '@/infra/prisma';
import { ImageGenerationService } from './image-generation.service';

// A retried planned picture (after a crash or a failed step) asks for the same key. The service must hand
// back the generation it already made, without a new paid job, a new slot or a new row.
describe('ImageGenerationService.create: retried requests', () => {
  it('returns the existing generation for a repeated key, and starts no new job', async () => {
    const existing = {
      id: '0190c8a2-0000-7000-8000-00000000abcd',
      status: 'succeeded',
      input: { brief: 'A jar on a kitchen table, morning light' },
      productId: null,
      productName: null,
      requested: 1,
      outputs: [],
      message: null,
      createdAt: new Date(),
      finishedAt: null,
    };
    const lock = jest.fn();
    const tx = {
      studioGeneration: { findUnique: jest.fn().mockResolvedValue(existing), create: jest.fn(), count: jest.fn() },
      $executeRaw: lock,
    };
    const prisma = { withTenant: (_w: string, work: (t: TenantTx) => unknown) => work(tx as unknown as TenantTx) } as unknown as PrismaService;
    const runner = { run: jest.fn(), fail: jest.fn() };
    const config = { get: () => 40 };
    const service = new ImageGenerationService(
      prisma,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      runner as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      {} as never,
      config as never,
    );

    const result = await service.create(
      { workspaceId: 'w1', userId: 'u1', role: 'owner' },
      { brief: 'A jar on a kitchen table, morning light', format: 'portrait', variants: 1 } as never,
      'plan:item-1',
    );

    expect(result.id).toBe(existing.id);
    expect(lock).not.toHaveBeenCalled();
    expect(tx.studioGeneration.create).not.toHaveBeenCalled();
    expect(runner.run).not.toHaveBeenCalled();
  });
});
