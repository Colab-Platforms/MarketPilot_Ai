'use client';

import { useState } from 'react';
import Image from 'next/image';
import { Plus, Search, Star } from 'lucide-react';
import type { ProductItem, ServiceItem } from '@marketpilot/contracts';
import { Alert, Button, Dialog, Skeleton, cn } from '@marketpilot/ui';
import { formatRupees } from '@/features/fields/field-draft';
import { useProducts, useServices, useUpdateProfile } from './profile-api';
import { ProductEditor } from './product-editor';
import { ServiceEditor } from './service-editor';

const VISIBLE_AT_FIRST = 6;
// Stand-in tiles for items without a photo, so the grid still reads at a glance.
const TILE_TONES = [
  'bg-success-subtle',
  'bg-accent-subtle',
  'bg-highlight-subtle',
  'bg-info-subtle',
  'bg-warning-subtle',
  'bg-muted',
];

interface Offering {
  id: string;
  name: string;
  priceMinor: number | null;
  detail: string | null;
  imageUrl: string | null;
  featured: boolean;
  source: 'website' | 'owner';
}

// The first words of the name, for the tile.
function shortName(name: string): string {
  return name.split(/\s+/).slice(0, 2).join(' ');
}

function OfferingCard({
  item,
  index,
  canEdit,
  starring,
  onStar,
  onEdit,
}: {
  item: Offering;
  index: number;
  canEdit: boolean;
  starring: boolean;
  onStar: () => void;
  onEdit: () => void;
}) {
  return (
    <li className="flex flex-col overflow-hidden rounded-lg border border-line bg-surface">
      {item.imageUrl ? (
        // Packshots come in every shape, so the whole photo is fitted on white, never cropped.
        <div
          aria-hidden="true"
          className="relative aspect-video border-b border-line bg-tile-white"
        >
          <Image
            src={item.imageUrl}
            alt=""
            fill
            unoptimized
            sizes="400px"
            className="object-contain p-2"
          />
        </div>
      ) : (
        <div
          aria-hidden="true"
          className={cn(
            'flex h-thumb items-end px-3 py-2 font-display text-heading font-bold text-ink',
            TILE_TONES[index % TILE_TONES.length],
          )}
        >
          <span className="line-clamp-2">{shortName(item.name)}</span>
        </div>
      )}
      <div className="flex flex-1 flex-col gap-1 p-3">
        <span className="text-body font-semibold">{item.name}</span>
        <span className="flex flex-wrap items-baseline gap-x-3 text-caption text-ink-secondary">
          <b className="text-body font-semibold tabular-nums text-ink">
            {item.priceMinor !== null ? formatRupees(item.priceMinor / 100) : 'No price'}
          </b>
          {item.detail ? <span>{item.detail}</span> : null}
        </span>
        <span className="mt-auto flex items-center gap-2 pt-1">
          <span className="flex flex-1 items-center gap-2 whitespace-nowrap text-caption font-medium text-ink-tertiary">
            <span
              aria-hidden="true"
              className={cn(
                'size-2 rounded-full',
                item.source === 'owner' ? 'bg-success' : 'bg-accent',
              )}
            />
            {item.source === 'owner' ? 'Added by you' : 'From website'}
          </span>
          {canEdit ? (
            <span className="-mr-2 flex items-center">
              <button
                type="button"
                aria-pressed={item.featured}
                aria-label={
                  item.featured
                    ? `${item.name} is a best seller. Remove the star`
                    : `Star ${item.name} as a best seller`
                }
                disabled={starring}
                onClick={onStar}
                className={cn(
                  'flex size-12 items-center justify-center rounded-md hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60',
                  item.featured ? 'text-warning' : 'text-ink-tertiary',
                )}
              >
                <Star
                  className="size-5"
                  strokeWidth={2}
                  fill={item.featured ? 'currentColor' : 'none'}
                  aria-hidden="true"
                />
              </button>
              <Button
                variant="ghost"
                className="min-h-touch px-2 font-semibold text-accent"
                aria-label={`Edit ${item.name}`}
                onClick={onEdit}
              >
                Edit
              </Button>
            </span>
          ) : item.featured ? (
            <Star className="size-4 text-warning" fill="currentColor" aria-label="Best seller" />
          ) : null}
        </span>
      </div>
    </li>
  );
}

function RemoveButton({
  name,
  removing,
  onRemove,
}: {
  name: string;
  removing: boolean;
  onRemove: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  return confirming ? (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={`Remove ${name}?`}>
      <span className="text-body text-ink-secondary">Remove {name}?</span>
      <Button variant="danger" className="min-h-touch" loading={removing} onClick={onRemove}>
        Remove
      </Button>
      <Button variant="ghost" className="min-h-touch" onClick={() => setConfirming(false)}>
        Keep
      </Button>
    </div>
  ) : (
    <Button
      variant="ghost"
      className="min-h-touch self-start text-danger"
      onClick={() => setConfirming(true)}
    >
      Remove {name}
    </Button>
  );
}

function ListLoading() {
  return (
    <div
      className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3"
      role="status"
      aria-live="polite"
    >
      <span className="sr-only">Loading</span>
      <Skeleton className="h-tile w-full" />
      <Skeleton className="h-tile w-full" />
      <Skeleton className="h-tile w-full" />
    </div>
  );
}

export function Catalogue({ canEdit }: { canEdit: boolean }) {
  const products = useProducts(true);
  const services = useServices(true);
  const update = useUpdateProfile();
  const [query, setQuery] = useState('');
  const [showAll, setShowAll] = useState(false);
  const [editing, setEditing] = useState<{ kind: 'product' | 'service'; id: string | null } | null>(
    null,
  );
  const [busy, setBusy] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);

  const productList = products.data?.products ?? [];
  const serviceList = services.data?.services ?? [];
  const needle = query.trim().toLowerCase();
  const matching = needle
    ? productList.filter((p) => `${p.name} ${p.category ?? ''}`.toLowerCase().includes(needle))
    : productList;
  const visible = showAll || needle ? matching : matching.slice(0, VISIBLE_AT_FIRST);
  const editingProduct =
    editing?.kind === 'product' ? (productList.find((p) => p.id === editing.id) ?? null) : null;
  const editingService =
    editing?.kind === 'service' ? (serviceList.find((s) => s.id === editing.id) ?? null) : null;

  function change(
    kind: 'products' | 'services',
    id: string,
    patch: { remove: true } | { featured: boolean },
    failMessage: string,
  ) {
    setBusy(id);
    setActionError(null);
    update.mutate(
      { [kind]: [{ id, ...patch }] },
      {
        onSuccess: () => {
          if ('remove' in patch) setEditing(null);
        },
        onSettled: () => setBusy(null),
        onError: () => setActionError(failMessage),
      },
    );
  }

  const asProduct = (p: ProductItem): Offering => ({
    id: p.id,
    name: p.name,
    priceMinor: p.priceMinor,
    detail: p.category,
    imageUrl: p.imageUrl ?? p.imageUrls[0] ?? null,
    featured: p.featured,
    source: p.source,
  });
  const asService = (s: ServiceItem): Offering => ({
    id: s.id,
    name: s.name,
    priceMinor: s.priceMinor,
    detail: s.durationMinutes ? `${s.durationMinutes} min` : null,
    imageUrl: null,
    featured: s.featured,
    source: s.source,
  });

  return (
    <div className="flex flex-col gap-4">
      {actionError ? <Alert tone="danger">{actionError}</Alert> : null}

      <section aria-labelledby="products-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h3 id="products-heading" className="flex-1 text-title font-semibold">
            Products
            {productList.length > 0 ? (
              <span className="font-medium text-ink-tertiary"> · {productList.length}</span>
            ) : null}
          </h3>
          {productList.length > VISIBLE_AT_FIRST ? (
            <label className="flex min-h-touch w-full items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 focus-within:ring-2 focus-within:ring-accent md:w-aside">
              <Search
                className="size-4 shrink-0 text-ink-tertiary"
                strokeWidth={2}
                aria-hidden="true"
              />
              <input
                aria-label="Search products"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search products"
                className="h-control min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-tertiary"
              />
            </label>
          ) : null}
          {canEdit ? (
            <Button
              variant="secondary"
              className="min-h-touch w-full md:w-auto"
              onClick={() => setEditing({ kind: 'product', id: null })}
            >
              <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
              Add product
            </Button>
          ) : null}
        </div>

        <Dialog
          open={editing?.kind === 'product'}
          onOpenChange={(open) => (open ? null : setEditing(null))}
          title={editingProduct ? 'Edit product' : 'Add a product'}
          description={
            editingProduct
              ? editingProduct.name
              : 'A name is enough to start. A photo and price make better posts.'
          }
          className="max-w-content"
        >
          <div className="flex flex-col gap-4">
            <ProductEditor
              key={editing?.id ?? 'new'}
              product={editingProduct}
              onDone={() => setEditing(null)}
            />
            {editingProduct ? (
              <div className="border-t border-line pt-3">
                <RemoveButton
                  name="this product"
                  removing={busy === editingProduct.id}
                  onRemove={() =>
                    change(
                      'products',
                      editingProduct.id,
                      { remove: true },
                      'We could not remove that product. Try again.',
                    )
                  }
                />
              </div>
            ) : null}
          </div>
        </Dialog>

        {products.isPending ? (
          <ListLoading />
        ) : products.isError ? (
          <Alert tone="danger">
            We could not load your products.{' '}
            <button
              type="button"
              className="underline underline-offset-2"
              onClick={() => void products.refetch()}
            >
              Try again
            </button>
          </Alert>
        ) : productList.length === 0 ? (
          <p className="rounded-lg border border-dashed border-line-strong p-5 text-body text-ink-secondary">
            No products yet. Add them here, or read your website from the top of this page and
            approve what we find.
          </p>
        ) : matching.length === 0 ? (
          <p className="text-body text-ink-secondary">No products match “{query.trim()}”.</p>
        ) : (
          <>
            <ul className="grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-2 xl:grid-cols-3">
              {visible.map((p, i) => (
                <OfferingCard
                  key={p.id}
                  item={asProduct(p)}
                  index={i}
                  canEdit={canEdit}
                  starring={busy === p.id}
                  onStar={() =>
                    change(
                      'products',
                      p.id,
                      { featured: !p.featured },
                      'We could not update the star. Try again.',
                    )
                  }
                  onEdit={() => setEditing({ kind: 'product', id: p.id })}
                />
              ))}
            </ul>
            {!needle && matching.length > VISIBLE_AT_FIRST ? (
              <Button
                variant="secondary"
                className="min-h-touch w-full md:w-auto md:self-start"
                onClick={() => setShowAll((v) => !v)}
              >
                {showAll ? 'Show fewer products' : `Show all ${matching.length} products`}
              </Button>
            ) : null}
            <p className="text-body text-ink-tertiary">
              Star your best sellers. We feature them more often in posts.
            </p>
          </>
        )}
      </section>

      <section aria-labelledby="services-heading" className="mt-2 flex flex-col gap-4">
        {serviceList.length === 0 && !services.isPending && !services.isError ? (
          <div className="flex flex-wrap items-center gap-4 rounded-lg border border-dashed border-line-strong p-5">
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <h3 id="services-heading" className="text-heading">
                Services
              </h3>
              <span className="text-body text-ink-secondary">
                None yet. If you offer appointments, consultations or tests, add them so we can
                promote them too.
              </span>
            </span>
            {canEdit ? (
              <Button
                variant="secondary"
                className="min-h-touch w-full md:w-auto"
                onClick={() => setEditing({ kind: 'service', id: null })}
              >
                Add a service
              </Button>
            ) : null}
          </div>
        ) : (
          <div className="flex flex-wrap items-center gap-3">
            <h3 id="services-heading" className="flex-1 text-title font-semibold">
              Services
              {serviceList.length > 0 ? (
                <span className="font-medium text-ink-tertiary"> · {serviceList.length}</span>
              ) : null}
            </h3>
            {canEdit ? (
              <Button
                variant="secondary"
                className="min-h-touch w-full md:w-auto"
                onClick={() => setEditing({ kind: 'service', id: null })}
              >
                <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
                Add service
              </Button>
            ) : null}
          </div>
        )}

        <Dialog
          open={editing?.kind === 'service'}
          onOpenChange={(open) => (open ? null : setEditing(null))}
          title={editingService ? 'Edit service' : 'Add a service'}
          description={
            editingService
              ? editingService.name
              : 'Appointments, consultations, tests or anything else you offer.'
          }
          className="max-w-content"
        >
          <div className="flex flex-col gap-4">
            <ServiceEditor
              key={editing?.id ?? 'new'}
              service={editingService}
              onDone={() => setEditing(null)}
            />
            {editingService ? (
              <div className="border-t border-line pt-3">
                <RemoveButton
                  name="this service"
                  removing={busy === editingService.id}
                  onRemove={() =>
                    change(
                      'services',
                      editingService.id,
                      { remove: true },
                      'We could not remove that service. Try again.',
                    )
                  }
                />
              </div>
            ) : null}
          </div>
        </Dialog>

        {services.isPending ? (
          <ListLoading />
        ) : services.isError ? (
          <Alert tone="danger">
            We could not load your services.{' '}
            <button
              type="button"
              className="underline underline-offset-2"
              onClick={() => void services.refetch()}
            >
              Try again
            </button>
          </Alert>
        ) : serviceList.length > 0 ? (
          <ul className="grid list-none grid-cols-1 gap-3 p-0 md:grid-cols-2 xl:grid-cols-3">
            {serviceList.map((s, i) => (
              <OfferingCard
                key={s.id}
                item={asService(s)}
                index={i + 3}
                canEdit={canEdit}
                starring={busy === s.id}
                onStar={() =>
                  change(
                    'services',
                    s.id,
                    { featured: !s.featured },
                    'We could not update the star. Try again.',
                  )
                }
                onEdit={() => setEditing({ kind: 'service', id: s.id })}
              />
            ))}
          </ul>
        ) : null}
      </section>
    </div>
  );
}
