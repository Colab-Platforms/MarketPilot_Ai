'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { classifyLink, type OnboardingState } from '@marketpilot/contracts';
import { BuyScreen, LinkScreen, ManualScreen } from './basics-screens';
import { StepFrame } from './step-frame';
import { buysFrom, channelsFor, type BuyOption } from './setup-copy';
import { useStepSubmit } from './use-step-submit';

interface SavedBasics {
  brandName?: string;
  websiteUrl?: string;
  city?: string;
  salesChannels?: string[];
  socialLinks?: string[];
}

type Screen = 'buy' | 'link' | 'manual';

function initialLinks(saved: SavedBasics): string[] {
  const links = [saved.websiteUrl, ...(saved.socialLinks ?? [])].filter((l): l is string => Boolean(l));
  return links.length > 0 ? links : [''];
}

function contactLink(isBusiness: boolean, raw: string): string | null | undefined {
  const value = raw.trim();
  if (!value) return undefined;
  if (isBusiness) {
    const digits = value.replace(/\D/g, '').replace(/^(91|0)(?=\d{10}$)/, '');
    return digits.length === 10 ? `https://wa.me/91${digits}` : null;
  }
  const handle = value.replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/\/.*$/, '');
  return /^[\w.]{1,30}$/.test(handle) ? `https://instagram.com/${handle}` : null;
}

export function BasicsStep({ state }: { state: OnboardingState }) {
  const t = useTranslations('onboarding.basics');
  const saved = (state.answers.basics ?? {}) as SavedBasics;
  const isBusiness = state.track === 'business';
  const { submit, saving, fieldErrors, setFieldErrors, formError } = useStepSubmit('basics');
  const [screen, setScreen] = useState<Screen>(isBusiness ? 'buy' : 'link');
  const [buys, setBuys] = useState<BuyOption[]>(buysFrom(saved.salesChannels));
  const [name, setName] = useState(saved.brandName ?? '');
  const [city, setCity] = useState(saved.city ?? '');
  const [links, setLinks] = useState<string[]>(() => initialLinks(saved));
  const [contact, setContact] = useState('');
  const [errors, setErrors] = useState<Record<string, string>>({});

  const offline = isBusiness && buys.length > 0 && !buys.includes('online');
  const allErrors: Record<string, string | undefined> = {
    ...errors,
    ...fieldErrors,
    ...(fieldErrors.websiteUrl ? { link0: fieldErrors.websiteUrl } : {}),
  };
  const clear = (key: string) => {
    setErrors(({ [key]: _a, ...rest }) => rest);
    setFieldErrors(({ [key]: _b, ...rest }) => rest);
  };

  const copyKey =
    screen === 'buy'
      ? 'buy'
      : screen === 'manual'
        ? isBusiness ? 'copy.businessManual' : 'copy.creatorManual'
        : !isBusiness ? 'copy.creatorLink' : offline ? 'copy.businessOffline' : 'copy.businessLink';
  const title = t(`${copyKey}.title` as 'buy.title');
  const description = t(`${copyKey}.description` as 'buy.description');

  function save(websiteUrl: string | undefined, socialLinks: string[], findOnline = false) {
    submit({
      brandName: name,
      city: city || undefined,
      websiteUrl,
      socialLinks,
      ...(findOnline && { findOnline: true }),
      ...(isBusiness && { salesChannels: channelsFor(buys) }),
    });
  }

  function submitLinks() {
    const next: Record<string, string> = {};
    if (!name.trim()) next.brandName = t('errors.name');
    let websiteUrl: string | undefined;
    const socialLinks: string[] = [];
    links.forEach((link, index) => {
      if (!link.trim()) {
        // A business can leave every link empty: it is then looked up online by name and city.
        if (index === 0 && !isBusiness) next.link0 = t('errors.link0');
        return;
      }
      const kind = classifyLink(link);
      if (!kind) next[`link${index}`] = t('errors.link');
      else if (kind.kind !== 'website') socialLinks.push(kind.url);
      else if (!websiteUrl) websiteUrl = kind.url;
      else next[`link${index}`] = t('errors.oneWebsite');
    });
    // Business names repeat across cities, so a web lookup needs the city to find the right one.
    if (isBusiness && !websiteUrl && !city.trim()) next.city = t('errors.cityLookup');
    setErrors(next);
    if (Object.keys(next).length === 0) save(websiteUrl, socialLinks, isBusiness && !websiteUrl);
  }

  function submitManual() {
    const next: Record<string, string> = {};
    if (!name.trim()) next.brandName = t('errors.name');
    const link = contactLink(isBusiness, contact);
    if (link === null) next.contact = isBusiness ? t('errors.whatsapp') : t('errors.instagram');
    setErrors(next);
    if (Object.keys(next).length === 0) save(undefined, link ? [link] : []);
  }

  function onSubmit() {
    if (screen === 'buy') {
      if (buys.length === 0) return setErrors({ buys: t('buy.pickOne') });
      setErrors({});
      return setScreen('link');
    }
    if (screen === 'link') return submitLinks();
    return submitManual();
  }

  const onBack = screen === 'manual' ? () => setScreen('link') : screen === 'link' && isBusiness ? () => setScreen('buy') : undefined;

  return (
    <StepFrame
      step="basics"
      title={title}
      description={description}
      error={formError}
      saving={saving}
      submitLabel={screen === 'link' && isBusiness ? t('readLinks') : undefined}
      onSubmit={onSubmit}
      onBack={onBack}
    >
      {screen === 'buy' ? (
        <BuyScreen
          buys={buys}
          error={allErrors.buys}
          onToggle={(id) => {
            setBuys((current) => (current.includes(id) ? current.filter((b) => b !== id) : [...current, id]));
            clear('buys');
          }}
        />
      ) : screen === 'link' ? (
        <LinkScreen
          isBusiness={isBusiness}
          offline={offline}
          name={name}
          city={city}
          links={links}
          errors={allErrors}
          onName={(value) => {
            setName(value);
            clear('brandName');
          }}
          onCity={(value) => {
            setCity(value);
            clear('city');
          }}
          onLink={(index, value) => {
            setLinks((current) => current.map((l, i) => (i === index ? value : l)));
            clear(`link${index}`);
            if (index === 0) clear('websiteUrl');
          }}
          onAddLink={() => setLinks((current) => [...current, ''])}
          onRemoveLink={(index) => setLinks((current) => current.filter((_, i) => i !== index))}
          onManual={() => {
            setErrors({});
            setScreen('manual');
          }}
        />
      ) : (
        <ManualScreen
          isBusiness={isBusiness}
          name={name}
          city={city}
          contact={contact}
          errors={allErrors}
          onName={(value) => {
            setName(value);
            clear('brandName');
          }}
          onCity={(value) => {
            setCity(value);
            clear('city');
          }}
          onContact={(value) => {
            setContact(value);
            clear('contact');
          }}
        />
      )}
    </StepFrame>
  );
}
