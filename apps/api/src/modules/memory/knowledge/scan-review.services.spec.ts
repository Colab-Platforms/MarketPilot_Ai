import type { BrandProfileService, BrandService } from '@/modules/brand';
import type { TenantTx } from '@/infra/prisma';
import { ScanReviewService } from './scan-review.service';

const context = { workspaceId: 'w1', brandId: 'b1', userId: 'u1' };
const row = {
  id: 'e1',
  kind: 'service',
  sourceTrust: 0.55,
  createdAt: new Date(0),
  payload: { name: 'Hair spa', description: 'A 45 minute treatment.', priceMinor: 80_000, currency: 'INR' },
};

function setup(existing: { id: string } | null) {
  const create = jest.fn();
  const update = jest.fn();
  const tx = {
    knowledgeExtraction: { findMany: jest.fn().mockResolvedValue([row]), update: jest.fn() },
    brandService: { findFirst: jest.fn().mockResolvedValue(existing), create, update },
  } as unknown as TenantTx;
  const brands = { applyVerifiedFields: jest.fn() } as unknown as BrandService;
  const profiles = { applyApproved: jest.fn().mockResolvedValue({ ok: true }) } as unknown as BrandProfileService;
  return { tx, create, update, review: new ScanReviewService(brands, profiles) };
}

describe('approving a scanned service', () => {
  it('adds it to the catalogue as verified', async () => {
    const { review, tx, create } = setup(null);
    await expect(review.apply(tx, context, [{ id: 'e1', action: 'approve' }])).resolves.toEqual({ approved: 1, rejected: 0 });
    expect(create).toHaveBeenCalledWith({
      data: expect.objectContaining({ workspaceId: 'w1', brandId: 'b1', name: 'Hair spa', priceMinor: 80_000, status: 'verified' }),
    });
  });

  it('updates the service of the same name instead of adding it twice', async () => {
    const { review, tx, create, update } = setup({ id: 's1' });
    await review.apply(tx, context, [{ id: 'e1', action: 'approve' }]);
    expect(update).toHaveBeenCalledWith(expect.objectContaining({ where: { id: 's1' } }));
    expect(create).not.toHaveBeenCalled();
  });
});
