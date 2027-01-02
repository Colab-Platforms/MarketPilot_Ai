'use client';

import { useState } from 'react';
import { Package, Pencil, Plus, Search } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Alert, Button, Dialog, Skeleton } from '@marketpilot/ui';
import { PageHeader } from '@/components/page-header';
import { useAuthStore } from '@/lib/auth-store';
import { OfferingDetail } from './offering-detail';
import { OfferingTile } from './offering-tile';
import { ProductEditor } from './product-editor';
import { useProducts, useServices } from './profile-api';
import { RemoveButton } from './remove-button';
import { ServiceEditor } from './service-editor';
import { useOfferingActions, type OfferingKind } from './use-offering-actions';

const EDIT_ROLES = new Set(['owner', 'admin', 'manager']);
const GRID = 'grid list-none grid-cols-2 gap-3 p-0 md:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5 2xl:grid-cols-6';
const CREATE_ROLES = new Set(['owner', 'admin', 'manager', 'creator']);

interface Editing {
  kind: OfferingKind;
  // Null while adding a new one.
  id: string | null;
  mode: 'view' | 'edit';
}

function GridSkeleton() {
  const t = useTranslations('brand.catalogue');
  return (
    <div className={GRID} role="status" aria-live="polite">
      <span className="sr-only">{t('loading')}</span>
      {Array.from({ length: 8 }, (_, i) => (
        <Skeleton key={i} className="aspect-portrait w-full" />
      ))}
    </div>
  );
}

export function ProductsPage() {
  const t = useTranslations('brand.catalogue');
  const tPage = useTranslations('shell.pages.products');
  const role = useAuthStore((state) => state.context?.role);
  const canEdit = role ? EDIT_ROLES.has(role) : false;
  const canCreate = role ? CREATE_ROLES.has(role) : false;
  const products = useProducts(true);
  const services = useServices(true);
  const { busy, error, change } = useOfferingActions();
  const [query, setQuery] = useState('');
  const [editing, setEditing] = useState<Editing | null>(null);
  const close = () => setEditing(null);
  const open = (kind: OfferingKind, id: string) => setEditing({ kind, id, mode: 'view' });
  const add = (kind: OfferingKind) => setEditing({ kind, id: null, mode: 'edit' });
  // Leaving the form goes back to the details; a new item has none, so the dialog closes.
  const leaveForm = () =>
    setEditing((current) => (current?.id ? { ...current, mode: 'view' } : null));

  const productList = products.data?.products ?? [];
  const serviceList = services.data?.services ?? [];
  const needle = query.trim().toLowerCase();
  const matching = needle
    ? productList.filter((p) => `${p.name} ${p.category ?? ''}`.toLowerCase().includes(needle))
    : productList;
  const product = editing?.kind === 'products' ? (productList.find((p) => p.id === editing.id) ?? null) : null;
  const service = editing?.kind === 'services' ? (serviceList.find((s) => s.id === editing.id) ?? null) : null;

  const selected = product
    ? { ...product, imageUrl: product.imageUrl ?? product.imageUrls[0] ?? null }
    : service
      ? { ...service, imageUrl: null, url: null }
      : null;
  // Matches the tint of the card that was opened.
  const selectedIndex = product ? matching.indexOf(product) : service ? serviceList.indexOf(service) + 3 : 0;

  function dialogTitle() {
    if (editing?.mode === 'view') return selected?.name ?? '';
    if (editing?.kind === 'services') return t(service ? 'editServiceTitle' : 'addServiceTitle');
    return t(product ? 'editProductTitle' : 'addProductTitle');
  }

  const addProduct = canEdit ? (
    <Button size="lg" onClick={() => add('products')}>
      <Plus className="size-4" strokeWidth={2} aria-hidden="true" />
      {t('addProduct')}
    </Button>
  ) : null;

  return (
    <div className="mx-auto flex w-full max-w-wide flex-col gap-6">
      <PageHeader
        size="large"
        title={tPage('title')}
        description={tPage('description')}
        actions={
          <div className="flex flex-wrap gap-3">
            {canEdit ? (
              <Button variant="secondary" size="lg" onClick={() => add('services')}>
                {t('addService')}
              </Button>
            ) : null}
            {addProduct}
          </div>
        }
      />

      {error ? <Alert tone="danger">{error}</Alert> : null}

      {products.isPending ? (
        <GridSkeleton />
      ) : products.isError ? (
        <Alert tone="danger">
          {t('productsLoadError')}{' '}
          <button type="button" className="underline underline-offset-2" onClick={() => void products.refetch()}>
            {t('tryAgain')}
          </button>
        </Alert>
      ) : productList.length === 0 ? (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-line-strong px-4 py-12 text-center">
          <Package className="size-6 text-ink-tertiary" strokeWidth={1.5} aria-hidden="true" />
          <p className="text-body text-ink-secondary">{t('page.empty')}</p>
          {addProduct}
        </div>
      ) : (
        <section aria-label={t('products')} className="flex flex-col gap-4">
          <div className="flex flex-wrap items-center gap-4">
            <label className="flex w-full items-center gap-2 rounded-lg border border-line-strong bg-surface px-3 focus-within:ring-2 focus-within:ring-accent md:max-w-form">
              <Search className="size-4 shrink-0 text-ink-tertiary" strokeWidth={2} aria-hidden="true" />
              <input
                type="search"
                aria-label={t('searchProducts')}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder={t('searchProducts')}
                className="h-control-lg min-w-0 flex-1 bg-transparent text-body outline-none placeholder:text-ink-tertiary"
              />
            </label>
            <p role="status" className="text-body text-ink-secondary">
              {t('page.count', { count: matching.length })}
            </p>
          </div>
          {matching.length === 0 ? (
            <div className="flex flex-col items-start gap-2">
              <p className="text-body text-ink-secondary">{t('noMatch', { query: query.trim() })}</p>
              <Button variant="secondary" onClick={() => setQuery('')}>
                {t('page.clearSearch')}
              </Button>
            </div>
          ) : (
            <>
              <ul className={GRID}>
                {matching.map((p, i) => (
                  <OfferingTile
                    key={p.id}
                    item={{ ...p, imageUrl: p.imageUrl ?? p.imageUrls[0] ?? null }}
                    index={i}
                    canEdit={canEdit}
                    starring={busy === p.id}
                    onStar={() => change('products', p.id, { featured: !p.featured }, t('starFail'))}
                    onOpen={() => open('products', p.id)}
                  />
                ))}
              </ul>
              {canEdit ? <p className="text-body text-ink-tertiary">{t('starHint')}</p> : null}
            </>
          )}
        </section>
      )}

      {services.isError ? (
        <Alert tone="danger">
          {t('servicesLoadError')}{' '}
          <button type="button" className="underline underline-offset-2" onClick={() => void services.refetch()}>
            {t('tryAgain')}
          </button>
        </Alert>
      ) : serviceList.length > 0 ? (
        <section aria-labelledby="services-heading" className="flex flex-col gap-4">
          <h2 id="services-heading" className="font-display text-title font-bold">
            {t('services')}
          </h2>
          <ul className={GRID}>
            {serviceList.map((s, i) => (
              <OfferingTile
                key={s.id}
                item={{ ...s, imageUrl: null }}
                index={i + 3}
                canEdit={canEdit}
                starring={busy === s.id}
                onStar={() => change('services', s.id, { featured: !s.featured }, t('starFail'))}
                onOpen={() => open('services', s.id)}
              />
            ))}
          </ul>
        </section>
      ) : null}

      <Dialog
        open={editing !== null}
        onOpenChange={(next) => (next ? null : close())}
        title={dialogTitle()}
        description={editing?.id ? undefined : t(editing?.kind === 'services' ? 'addServiceHelp' : 'addProductHelp')}
        className="max-w-dialog"
      >
        {editing && editing.mode === 'view' && selected ? (
          <>
            {error ? <Alert tone="danger">{error}</Alert> : null}
            <OfferingDetail
              item={selected}
              index={selectedIndex}
              canCreate={canCreate}
              footer={
                canEdit ? (
                  <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
                    <RemoveButton
                      key={selected.id}
                      name={t(editing.kind === 'products' ? 'thisProduct' : 'thisService')}
                      removing={busy === selected.id}
                      onRemove={() =>
                        change(
                          editing.kind,
                          selected.id,
                          { remove: true },
                          t(editing.kind === 'products' ? 'removeProductFail' : 'removeServiceFail'),
                          close,
                        )
                      }
                    />
                    <Button variant="secondary" className="ml-auto min-h-touch" onClick={() => setEditing({ ...editing, mode: 'edit' })}>
                      <Pencil className="size-4" strokeWidth={2} aria-hidden="true" />
                      {t('card.edit')}
                    </Button>
                  </div>
                ) : null
              }
            />
          </>
        ) : editing?.kind === 'products' ? (
          <ProductEditor key={editing.id ?? 'new'} product={product} onDone={leaveForm} />
        ) : editing?.kind === 'services' ? (
          <ServiceEditor key={editing.id ?? 'new'} service={service} onDone={leaveForm} />
        ) : null}
      </Dialog>
    </div>
  );
}
