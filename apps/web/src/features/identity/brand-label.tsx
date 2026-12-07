'use client';

import { useTranslations } from 'next-intl';
import { Skeleton, initialsOf } from '@marketpilot/ui';
import { useOnboarding } from '@/features/onboarding/onboarding-api';

export function BrandLabel() {
  const t = useTranslations('shell.topbar');
  const query = useOnboarding();
  if (query.isPending) return <Skeleton className="h-8 w-tile" />;

  const name = query.data?.brand.name ?? t('yourWorkspace');
  return (
    <div className="flex min-w-0 items-center gap-3 px-1">
      <span
        aria-hidden="true"
        className="flex size-8 shrink-0 items-center justify-center rounded-md bg-accent-subtle text-label font-bold text-accent"
      >
        {initialsOf(name)}
      </span>
      <div className="flex min-w-0 flex-col">
        <p className="truncate text-body font-semibold text-ink">{name}</p>
        <p className="hidden text-caption font-medium text-ink-tertiary md:block">{t('brandWorkspace')}</p>
      </div>
    </div>
  );
}
