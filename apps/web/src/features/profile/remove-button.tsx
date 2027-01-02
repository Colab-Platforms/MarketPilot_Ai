'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Button } from '@marketpilot/ui';

export function RemoveButton({
  name,
  removing,
  onRemove,
}: {
  name: string;
  removing: boolean;
  onRemove: () => void;
}) {
  const t = useTranslations('brand.catalogue.remove');
  const [confirming, setConfirming] = useState(false);
  return confirming ? (
    <div className="flex flex-wrap items-center gap-2" role="group" aria-label={t('ask', { name })}>
      <span className="text-body text-ink-secondary">{t('ask', { name })}</span>
      <Button variant="danger" className="min-h-touch" loading={removing} onClick={onRemove}>
        {t('confirm')}
      </Button>
      <Button variant="ghost" className="min-h-touch" onClick={() => setConfirming(false)}>
        {t('keep')}
      </Button>
    </div>
  ) : (
    <Button
      variant="ghost"
      className="min-h-touch self-start text-danger"
      onClick={() => setConfirming(true)}
    >
      {t('button', { name })}
    </Button>
  );
}
