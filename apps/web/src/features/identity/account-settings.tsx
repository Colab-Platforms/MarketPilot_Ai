'use client';

import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { CreditCard, IdCard, MessageCircle, Radio, SlidersHorizontal, Trash2, UserRound } from 'lucide-react';
import { Avatar, Badge, Card } from '@marketpilot/ui';
import { BillingPanel } from '@/features/billing/billing-panel';
import { useAuthStore } from '@/lib/auth-store';
import { ChannelsPanel } from '@/features/publishing/channels-panel';
import { DeleteAccount } from './delete-account';
import { LanguageSetting } from './language-setting';
import { SettingsNav, type SettingsNavGroup } from './settings-nav';
import { ThemeSetting } from './theme-setting';

function Section({ id, title, description, children }: { id: string; title: string; description?: string; children: React.ReactNode }) {
  return (
    <Card id={id} className="flex scroll-mt-8 flex-col gap-5">
      <div>
        <h2 className="font-display text-heading font-bold">{title}</h2>
        {description ? <p className="mt-1 text-body text-ink-secondary">{description}</p> : null}
      </div>
      {children}
    </Card>
  );
}

function GroupHeading({ title, description }: { title: string; description: string }) {
  return (
    <div>
      <h2 className="font-display text-title font-bold">{title}</h2>
      <p className="mt-1 text-body text-ink-secondary">{description}</p>
    </div>
  );
}

function PreferenceRow({ title, description, children }: { title: string; description: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between sm:gap-6">
      <div className="min-w-0">
        <p className="text-body font-semibold text-ink">{title}</p>
        <p className="text-body text-ink-secondary">{description}</p>
      </div>
      <div className="shrink-0">{children}</div>
    </div>
  );
}

const MANAGE_ROLES = new Set(['owner', 'admin', 'manager']);

export function AccountSettings({ metaResult }: { metaResult?: string }) {
  const t = useTranslations('settings');
  const tc = useTranslations('common');
  const context = useAuthStore((state) => state.context);
  if (!context) return null;

  const icon = 'size-4';
  const groups: SettingsNavGroup[] = [
    {
      title: t('nav.account'),
      items: [
        { id: 'profile', label: t('nav.profile'), icon: <UserRound className={icon} strokeWidth={1.5} aria-hidden="true" /> },
        { id: 'preferences', label: t('nav.preferences'), icon: <SlidersHorizontal className={icon} strokeWidth={1.5} aria-hidden="true" /> },
      ],
    },
    {
      title: t('nav.workspace'),
      items: [
        { id: 'channels', label: t('nav.channels'), icon: <Radio className={icon} strokeWidth={1.5} aria-hidden="true" /> },
        { id: 'billing', label: t('nav.billing'), icon: <CreditCard className={icon} strokeWidth={1.5} aria-hidden="true" /> },
        { id: 'brand', label: t('nav.brand'), icon: <IdCard className={icon} strokeWidth={1.5} aria-hidden="true" /> },
        { id: 'delete-account', label: t('deleteAccount.nav'), icon: <Trash2 className={icon} strokeWidth={1.5} aria-hidden="true" /> },
      ],
    },
  ];

  return (
    <div className="flex flex-col gap-6 lg:flex-row lg:gap-12">
      <SettingsNav groups={groups} label={t('nav.label')} />

      <div className="flex min-w-0 flex-1 flex-col gap-6">
        <GroupHeading title={t('groups.account.title')} description={t('groups.account.description')} />

        <Section id="profile" title={t('profile.title')} description={t('profile.description')}>
          <div className="flex items-center gap-4">
            <Avatar name={context.user.name} size="lg" />
            <div className="min-w-0">
              <p className="truncate text-body font-semibold text-ink">{context.user.name}</p>
              <p className="truncate text-body text-ink-secondary">{context.user.email}</p>
            </div>
          </div>
          <dl className="grid grid-cols-1 gap-4 border-t border-line pt-5 sm:grid-cols-2">
            <div>
              <dt className="text-body text-ink-secondary">{t('profile.workspace')}</dt>
              <dd className="text-body font-semibold text-ink">{context.workspace.name}</dd>
            </div>
            <div>
              <dt className="text-body text-ink-secondary">{t('profile.role')}</dt>
              <dd>
                <Badge tone="accent">{tc(`roles.${context.role}`)}</Badge>
              </dd>
            </div>
          </dl>
        </Section>

        <Section id="preferences" title={t('preferences.title')}>
          <PreferenceRow title={t('preferences.theme.title')} description={t('preferences.theme.description')}>
            <ThemeSetting />
          </PreferenceRow>
          <div className="border-t border-line pt-5">
            <PreferenceRow title={t('language.title')} description={t('language.description')}>
              <LanguageSetting />
            </PreferenceRow>
          </div>
        </Section>

        <div className="pt-4">
          <GroupHeading
            title={t('groups.workspace.title', { name: context.workspace.name })}
            description={t('groups.workspace.description')}
          />
        </div>

        <Section id="channels" title={t('channels.title')} description={t('channels.description')}>
          <ChannelsPanel result={metaResult} canManage={MANAGE_ROLES.has(context.role)} />
          <div className="flex items-center gap-3 border-t border-line pt-4">
            <span className="flex size-8 items-center justify-center rounded-sm bg-subtle text-ink-secondary">
              <MessageCircle className="size-4" strokeWidth={1.5} aria-hidden="true" />
            </span>
            <span className="flex-1 text-body font-semibold text-ink">WhatsApp</span>
            <Badge>{t('channels.comingSoon')}</Badge>
          </div>
        </Section>

        <Section id="billing" title={t('billing.title')} description={t('billing.description')}>
          <BillingPanel />
        </Section>

        <Section id="brand" title={t('brand.title')} description={t('brand.description')}>
          <Link href="/brand" className="text-body font-semibold text-accent underline underline-offset-2">
            {t('brand.open')}
          </Link>
        </Section>

        <Section id="delete-account" title={t('deleteAccount.title')} description={t('deleteAccount.description')}>
          <DeleteAccount email={context.user.email} isOwner={context.role === 'owner'} />
        </Section>
      </div>
    </div>
  );
}
