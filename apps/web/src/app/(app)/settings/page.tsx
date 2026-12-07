import type { Metadata } from 'next';
import { getTranslations } from 'next-intl/server';
import { PageHeader } from '@/components/page-header';
import { AccountSettings } from '@/features/identity/account-settings';

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations('settings');
  return { title: t('title') };
}

export default async function SettingsPage() {
  const t = await getTranslations('settings');
  return (
    <div className="mx-auto w-full max-w-content">
      <PageHeader title={t('title')} description={t('description')} />
      <AccountSettings />
    </div>
  );
}
