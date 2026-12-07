'use client';

import { useTranslations } from 'next-intl';
import { Coins, Facebook, Instagram, MessageCircle, type LucideIcon } from 'lucide-react';
import { Avatar, Badge, Button, Card } from '@marketpilot/ui';
import { CREDIT_BALANCE } from '@/features/billing/credits-card';
import { useAuthStore } from '@/lib/auth-store';
import { LanguageSetting } from './language-setting';

function Section({ id, title, description, children }: { id: string; title: string; description: string; children: React.ReactNode }) {
  return (
    <Card id={id} className="flex scroll-mt-16 flex-col gap-5">
      <div>
        <h2 className="text-heading">{title}</h2>
        <p className="mt-1 text-caption text-ink-secondary">{description}</p>
      </div>
      {children}
    </Card>
  );
}

const CHANNELS: { label: string; icon: LucideIcon }[] = [
  { label: 'Instagram', icon: Instagram },
  { label: 'Facebook', icon: Facebook },
  { label: 'WhatsApp', icon: MessageCircle },
];

export function AccountSettings() {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const context = useAuthStore((state) => state.context);
  if (!context) return null;

  return (
    <div className="flex flex-col gap-6">
      <Section id="profile" title={t('profile.title')} description={t('profile.description')}>
        <div className="flex items-center gap-4">
          <Avatar name={context.user.name} size="lg" />
          <div className="min-w-0">
            <p className="truncate text-label text-ink">{context.user.name}</p>
            <p className="truncate text-caption text-ink-secondary">{context.user.email}</p>
          </div>
        </div>
        <dl className="grid grid-cols-1 gap-4 border-t border-line pt-5 sm:grid-cols-2">
          <div>
            <dt className="text-caption text-ink-secondary">{t('profile.workspace')}</dt>
            <dd className="text-label text-ink">{context.workspace.name}</dd>
          </div>
          <div>
            <dt className="text-caption text-ink-secondary">{t('profile.role')}</dt>
            <dd>
              <Badge tone="accent">{tc(`roles.${context.role}`)}</Badge>
            </dd>
          </div>
        </dl>
      </Section>

      <Section id="language" title={t('language.title')} description={t('language.description')}>
        <LanguageSetting />
      </Section>

      <Section id="channels" title={t('channels.title')} description={t('channels.description')}>
        <ul className="flex flex-col">
          {CHANNELS.map(({ label, icon: Icon }) => (
            <li key={label} className="flex items-center gap-3 border-t border-line py-3 first:border-t-0 first:pt-0 last:pb-0">
              <span className="flex size-8 items-center justify-center rounded-sm bg-subtle text-ink-secondary">
                <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
              </span>
              <span className="flex-1 text-label text-ink">{label}</span>
              <Badge>{t('channels.comingSoon')}</Badge>
            </li>
          ))}
        </ul>
      </Section>

      <Section id="billing" title={t('billing.title')} description={t('billing.description')}>
        <div className="flex flex-wrap items-center gap-4">
          <span className="flex size-12 items-center justify-center rounded-md bg-accent-subtle text-accent">
            <Coins className="size-5" strokeWidth={1.5} aria-hidden="true" />
          </span>
          <div className="flex-1">
            <p className="text-metric tabular-nums text-ink">{CREDIT_BALANCE}</p>
            <p className="text-caption text-ink-secondary">{t('billing.creditsLeft')}</p>
          </div>
          <Button variant="secondary" disabled>
            {t('billing.topUp')}
          </Button>
        </div>
      </Section>
    </div>
  );
}
