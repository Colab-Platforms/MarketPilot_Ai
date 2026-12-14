import type { BrandProduct, BrandService } from '@prisma/client';
import type { OfferingKind } from '@marketpilot/contracts';
import type { TenantTx } from '@/infra/prisma';
import { price } from './context-builder';

export interface Offering {
  kind: OfferingKind;
  id: string;
  name: string;
  category: string | null;
  description: string | null;
  price: string | null;
  // Services have no photos yet, so their pictures are drawn from the description.
  imageUrls: string[];
  // The owner's best seller (the star in Brand profile).
  featured: boolean;
  inStock: boolean;
}

const isFeatured = (attributes: unknown) =>
  typeof attributes === 'object' && attributes !== null && (attributes as { featured?: unknown }).featured === true;

function ofProduct(row: BrandProduct): Offering {
  return {
    kind: 'product',
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    price: price(row.priceMinor, row.currency),
    imageUrls: row.imageUrls.filter((url) => url.startsWith('https://')),
    featured: isFeatured(row.attributes),
    inStock: row.availability !== 'out_of_stock',
  };
}

function ofService(row: BrandService): Offering {
  const benefits = row.benefits.length > 0 ? `Benefits: ${row.benefits.join(', ')}.` : null;
  return {
    kind: 'service',
    id: row.id,
    name: row.name,
    category: null,
    description: [row.description, benefits].filter(Boolean).join(' ') || null,
    price: price(row.priceMinor, row.currency),
    imageUrls: [],
    featured: isFeatured(row.attributes),
    inStock: true,
  };
}

export async function findOffering(tx: TenantTx, brandId: string, id: string): Promise<Offering | null> {
  const where = { id, brandId, status: { not: 'rejected' as const } };
  const product = await tx.brandProduct.findFirst({ where });
  if (product) return ofProduct(product);
  const service = await tx.brandService.findFirst({ where });
  return service ? ofService(service) : null;
}

export async function listOfferings(tx: TenantTx, brandId: string): Promise<Offering[]> {
  const query = {
    where: { brandId, status: { in: ['verified' as const, 'candidate' as const] } },
    orderBy: { createdAt: 'asc' as const },
  };
  const [products, services] = await Promise.all([tx.brandProduct.findMany(query), tx.brandService.findMany(query)]);
  return [...products.map(ofProduct), ...services.map(ofService)];
}
