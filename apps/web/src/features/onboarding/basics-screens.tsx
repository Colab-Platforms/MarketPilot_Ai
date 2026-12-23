'use client';

import { Fragment, useState } from 'react';
import { Globe, Lock, MapPin, MessageCircle, Plus, Store } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { ChoiceCard, Field, FieldGroup, Input, cn } from '@marketpilot/ui';
import { entryInput } from '@/features/identity/entry-styles';
import { LinkField } from './link-field';
import { BUY_OPTIONS, type BuyOption } from './setup-copy';

const buyIcons: Record<BuyOption, typeof Globe> = { online: Globe, shop: Store, whatsapp: MessageCircle };

export function BuyScreen({ buys, error, onToggle }: { buys: BuyOption[]; error?: string; onToggle: (id: BuyOption) => void }) {
  const t = useTranslations('onboarding.basics.buy');
  const chosen = BUY_OPTIONS.filter((o) => buys.includes(o.id));
  return (
    <FieldGroup legend={t('legend')} error={error}>
      <div className="grid gap-4 md:grid-cols-2">
        {BUY_OPTIONS.map((option, index) => {
          const Icon = buyIcons[option.id];
          return (
            <ChoiceCard
              key={option.id}
              size="lg"
              type="checkbox"
              name="buy"
              value={option.id}
              checked={buys.includes(option.id)}
              onChange={() => onToggle(option.id)}
              className={index === 0 ? 'md:col-span-2' : undefined}
              icon={<Icon className="size-6" strokeWidth={1.8} aria-hidden="true" />}
              title={t(`options.${option.id}.title`)}
              description={t(`options.${option.id}.description`)}
              footer={
                <span className="mt-3 flex flex-col gap-1 border-t border-line pt-3">
                  <span className="text-caption font-semibold text-ink-tertiary">{t('askPeople')}</span>
                  <span className="text-body font-semibold text-accent">{t(`options.${option.id}.cta`)}</span>
                </span>
              }
            />
          );
        })}
      </div>
      <p aria-live="polite" className="text-body text-ink-tertiary">
        {chosen.length === 0 ? t('pickAll') : t('willSay', { ctas: chosen.map((o) => `“${t(`options.${o.id}.cta`)}”`).join(', ') })}
      </p>
    </FieldGroup>
  );
}

interface LinkScreenProps {
  isBusiness: boolean;
  offline: boolean;
  name: string;
  city: string;
  links: string[];
  errors: Record<string, string | undefined>;
  onName: (value: string) => void;
  onCity: (value: string) => void;
  onLink: (index: number, value: string) => void;
  onAddLink: () => void;
  onRemoveLink: (index: number) => void;
  onManual: () => void;
}

const MAX_LINKS = 3;

export function LinkScreen(props: LinkScreenProps) {
  const t = useTranslations('onboarding.basics');
  const { isBusiness, offline, links, errors } = props;
  const [tipOpen, setTipOpen] = useState(false);
  const variant = !isBusiness ? 'creator' : offline ? 'offline' : 'online';
  const mainLabel = t(`linkLabels.${variant}`);
  const mainPlaceholder = t(`placeholders.${variant}`);

  return (
    <>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label={isBusiness ? t('fields.businessName') : t('fields.creatorName')} error={errors.brandName}>
          <Input value={props.name} onChange={(e) => props.onName(e.target.value)} autoComplete="organization" autoFocus className={entryInput} />
        </Field>
        <Field label={t('fields.city')} optional={!isBusiness} error={errors.city}>
          <Input value={props.city} onChange={(e) => props.onCity(e.target.value)} autoComplete="address-level2" className={entryInput} />
        </Field>
      </div>

      {links.map((link, index) => (
        <Fragment key={index}>
        <LinkField
          label={index === 0 ? mainLabel : t('linkLabels.another')}
          value={link}
          placeholder={index === 0 ? mainPlaceholder : t('placeholders.another')}
          error={errors[`link${index}`]}
          onChange={(value) => props.onLink(index, value)}
          onRemove={index > 0 ? () => props.onRemoveLink(index) : undefined}
        />
        {index === 0 && isBusiness ? (
          <p className="-mt-2 flex flex-col gap-1 text-body text-ink-tertiary">
            <span>{t('findOnlineHint')}</span>
            {t.rich('noWebsite', {
              a: (chunks) => (
                <a
                  href="https://colabplatforms.ai"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="rounded-sm font-semibold text-accent underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
                >
                  {chunks}
                </a>
              ),
            })}
          </p>
        ) : null}
        </Fragment>
      ))}

      {links.length < MAX_LINKS ? (
        <button type="button" onClick={props.onAddLink} className="flex min-h-touch items-center gap-2 self-start rounded-sm text-body font-semibold text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent">
          <Plus className="size-5" strokeWidth={2.2} aria-hidden="true" />
          {isBusiness ? t('addLinks.business') : t('addLinks.creator')}
        </button>
      ) : null}

      {isBusiness ? (
        <div className="flex flex-col gap-2">
          <button
            type="button"
            aria-expanded={tipOpen}
            onClick={() => setTipOpen((open) => !open)}
            className="flex min-h-touch items-center gap-2 self-start rounded-sm text-body font-semibold text-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          >
            <MapPin className="size-5" strokeWidth={2} aria-hidden="true" />
            {t('maps.toggle')}
          </button>
          {tipOpen ? (
            <ol className="m-0 flex flex-col gap-2 rounded-lg border border-line bg-surface py-4 pl-12 pr-4 text-body text-ink-secondary">
              <li>{t('maps.step1')}</li>
              <li>{t.rich('maps.step2', { b: (chunks) => <b className="text-ink">{chunks}</b> })}</li>
              <li>{t.rich('maps.step3', { b: (chunks) => <b className="text-ink">{chunks}</b> })}</li>
            </ol>
          ) : null}
        </div>
      ) : null}

      <p className="flex items-start gap-3 rounded-lg bg-subtle p-4 text-body text-ink-secondary">
        <Lock className="mt-0.5 size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
        {t('privacy')}
      </p>

      <div className="flex items-center gap-3 text-body text-ink-tertiary" role="separator" aria-label={t('or')}>
        <span className="h-px flex-1 bg-line" />
        {t('or')}
        <span className="h-px flex-1 bg-line" />
      </div>
      <button
        type="button"
        onClick={props.onManual}
        className="h-control-lg rounded-lg border border-line-strong text-heading font-semibold transition-colors duration-fast ease-standard hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas"
      >
        {t(`none.${variant === 'online' ? 'business' : variant}`)}
      </button>
    </>
  );
}

interface ManualScreenProps {
  isBusiness: boolean;
  name: string;
  city: string;
  contact: string;
  errors: Record<string, string | undefined>;
  onName: (value: string) => void;
  onCity: (value: string) => void;
  onContact: (value: string) => void;
}

export function ManualScreen(props: ManualScreenProps) {
  const t = useTranslations('onboarding.basics');
  const { isBusiness, errors } = props;
  return (
    <>
      <Field label={isBusiness ? t('fields.businessName') : t('fields.creatorName')} error={errors.brandName}>
        <Input value={props.name} onChange={(e) => props.onName(e.target.value)} autoComplete="organization" autoFocus className={entryInput} />
      </Field>
      <div className="grid gap-4 md:grid-cols-2">
        <Field label={t('fields.city')} optional error={errors.city}>
          <Input value={props.city} onChange={(e) => props.onCity(e.target.value)} autoComplete="address-level2" className={entryInput} />
        </Field>
        <Field
          label={isBusiness ? t('fields.whatsapp') : t('fields.instagram')}
          optional
          error={errors.contact}
        >
          <Input
            value={props.contact}
            onChange={(e) => props.onContact(e.target.value)}
            inputMode={isBusiness ? 'numeric' : 'text'}
            placeholder={isBusiness ? '98765 43210' : '@yourname'}
            className={cn(entryInput, 'tabular-nums')}
          />
        </Field>
      </div>
      <p className="text-body text-ink-tertiary">
        {t('manualHint')}
      </p>
    </>
  );
}
