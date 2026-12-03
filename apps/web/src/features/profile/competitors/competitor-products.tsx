'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Package } from 'lucide-react';
import type { Competitor, CompetitorProfile } from '@marketpilot/contracts';

type Product = CompetitorProfile['products'][number];

function ProductCard({ product }: { product: Product }) {
  const [broken, setBroken] = useState(false);
  return (
    <li className="flex flex-col overflow-hidden rounded-md border border-line bg-surface">
      <span className="relative flex aspect-square items-center justify-center bg-subtle">
        {product.imageUrl && !broken ? (
          <Image src={product.imageUrl} alt="" fill unoptimized className="object-contain p-3" onError={() => setBroken(true)} />
        ) : (
          <Package className="size-8 text-ink-tertiary" strokeWidth={1.5} aria-hidden="true" />
        )}
      </span>
      <span className="flex flex-col gap-1 p-3">
        <span className="line-clamp-2 text-label text-ink">{product.name}</span>
        {product.price ? <span className="text-body text-ink-secondary">{product.price}</span> : null}
      </span>
    </li>
  );
}

function byCategory(products: Product[]): [string, Product[]][] {
  const groups = new Map<string, Product[]>();
  for (const product of products) {
    const key = product.category ?? '';
    groups.set(key, [...(groups.get(key) ?? []), product]);
  }
  // Named categories first; whatever has none goes last.
  return [...groups].sort(([a], [b]) => Number(a === '') - Number(b === ''));
}

export function CompetitorProducts({ competitor }: { competitor: Competitor }) {
  const found = competitor.research.profile?.products ?? [];
  const products: Product[] =
    found.length > 0
      ? found
      : competitor.offerings.map((name) => ({ name, category: null, price: null, imageUrl: null }));
  if (products.length === 0) return <p className="text-body text-ink-tertiary">Not found on their website.</p>;

  const groups = byCategory(products);
  return (
    <>
      {groups.map(([category, items]) => (
        <div key={category} className="flex flex-col gap-2">
          {category || groups.length > 1 ? (
            <p className="flex items-baseline gap-2">
              <strong className="text-heading">{category || 'Other'}</strong>
              <span className="text-caption text-ink-secondary">
                {items.length} {items.length === 1 ? 'product' : 'products'}
              </span>
            </p>
          ) : null}
          <ul className="grid grid-cols-2 gap-3 md:grid-cols-3">
            {items.map((product, index) => (
              <ProductCard key={`${product.name}-${product.imageUrl ?? index}`} product={product} />
            ))}
          </ul>
        </div>
      ))}
    </>
  );
}
