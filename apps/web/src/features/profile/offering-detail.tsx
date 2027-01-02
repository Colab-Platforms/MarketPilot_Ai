'use client';

import { useState, type FormEvent, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Button, Field, Input } from '@marketpilot/ui';
import { formatRupees } from '@/features/fields/field-draft';
import { createPostHref, OFFER_MAX_CHARS } from '@/features/studio/create-prefill';
import { OfferingArt } from './offering-tile';

interface OfferingDetailProps {
  item: {
    id: string;
    name: string;
    priceMinor: number | null;
    description: string | null;
    imageUrl: string | null;
    url: string | null;
  };
  index: number;
  canCreate: boolean;
  footer: ReactNode;
}

const withScheme = (url: string) => (/^https?:\/\//i.test(url) ? url : `https://${url}`);

export function OfferingDetail({ item, index, canCreate, footer }: OfferingDetailProps) {
  const t = useTranslations('brand.catalogue');
  const router = useRouter();
  const [offer, setOffer] = useState('');

  function createPost(event: FormEvent) {
    event.preventDefault();
    router.push(createPostHref(item.id, offer));
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 md:grid-cols-5 md:gap-6">
        <div className="md:col-span-2">
          <OfferingArt name={item.name} imageUrl={item.imageUrl} index={index} />
        </div>
        <div className="flex min-w-0 flex-col gap-3 md:col-span-3">
          <p className="font-display text-title font-bold tabular-nums">
            {item.priceMinor === null ? t('card.noPrice') : formatRupees(item.priceMinor / 100)}
          </p>
          <p className="text-body text-ink-secondary">{item.description ?? t('page.noDescription')}</p>
          {item.url ? (
            <p className="truncate text-body text-ink-secondary">
              {t('detail.page')}{' '}
              <a
                href={withScheme(item.url)}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-accent underline-offset-2 hover:underline"
              >
                {item.url.replace(/^https?:\/\/(www\.)?/i, '')}
              </a>
            </p>
          ) : null}
          {canCreate ? (
            <form onSubmit={createPost} className="flex flex-col gap-3 rounded-xl bg-accent-subtle p-4">
              <div>
                <h3 className="text-heading">{t('detail.makeTitle')}</h3>
                <p className="text-label font-normal text-ink-secondary">{t('detail.makeHelp')}</p>
              </div>
              <Field label={t('detail.offer')} optional>
                <Input
                  value={offer}
                  maxLength={OFFER_MAX_CHARS}
                  placeholder={t('detail.offerPlaceholder')}
                  onChange={(e) => setOffer(e.target.value)}
                />
              </Field>
              <Button type="submit" size="lg" className="w-full">
                {t('detail.create')}
                <ArrowRight className="size-4" strokeWidth={2} aria-hidden="true" />
              </Button>
            </form>
          ) : null}
        </div>
      </div>
      {footer}
    </div>
  );
}
