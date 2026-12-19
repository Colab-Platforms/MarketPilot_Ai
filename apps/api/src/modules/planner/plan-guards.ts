import { ErrorCode, type PostPlatform } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import type { TenantTx } from '@/infra/prisma';

  // A chosen product or service must belong to this brand, and not be rejected.
export async function assertProducts(tx: TenantTx, brandId: string, productIds: string[]): Promise<void> {
    if (productIds.length === 0) return;
    const where = { brandId, id: { in: productIds }, status: { not: 'rejected' as const } };
    const [products, services] = await Promise.all([
      tx.brandProduct.findMany({ where, select: { id: true } }),
      tx.brandService.findMany({ where, select: { id: true } }),
    ]);
    const found = new Set([...products, ...services].map((row) => row.id));
    if (productIds.some((id) => !found.has(id))) {
      throw new DomainError(ErrorCode.Validation, 'Pick products from your catalogue', 400, { fields: { productIds: 'Pick products from your catalogue' } });
    }
}

  // Every chosen place needs a connected account now; a later connection does not count.
export async function assertPlatforms(tx: TenantTx, brandId: string, platforms: readonly PostPlatform[]): Promise<void> {
    const connected = await tx.socialConnection.findMany({
      where: { brandId, status: 'connected', platform: { in: [...platforms] } },
      select: { platform: true },
      distinct: ['platform'],
    });
    const missing = platforms.filter((platform) => !connected.some((c) => c.platform === platform));
    if (missing.length > 0) {
      const names = missing.map((p) => (p === 'instagram' ? 'Instagram' : 'Facebook')).join(' and ');
      throw new DomainError(ErrorCode.Validation, `Connect ${names} in Settings first`, 400, { fields: { platforms: `${names} is not connected` } });
    }
}

