'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { Button, Dialog } from '@marketpilot/ui';
import { useAuthStore } from '@/lib/auth-store';
import { useStrategy } from './strategy-api';

const STORAGE_KEY = 'mp.strategy-prompt';

const seen = (id: string) => {
  try {
    return localStorage.getItem(`${STORAGE_KEY}.${id}`) !== null;
  } catch {
    return true;
  }
};
const remember = (id: string) => {
  try {
    localStorage.setItem(`${STORAGE_KEY}.${id}`, '1');
  } catch {
    // Private browsing: the popup simply shows again next time.
  }
};

// On Create: a popup the first time, and a card that stays as the way in.
export function StrategyPrompt() {
  const t = useTranslations('strategy.prompt');
  const router = useRouter();
  const workspaceId = useAuthStore((state) => state.context?.workspace.id);
  const { data } = useStrategy();
  const [open, setOpen] = useState(false);
  const missing = Boolean(data?.available && data.canManage && !data.approved && !data.draft);

  useEffect(() => {
    if (missing && workspaceId && !seen(workspaceId)) setOpen(true);
  }, [missing, workspaceId]);

  if (!data?.available || (!data.canManage && !data.approved)) return null;

  const close = () => {
    if (workspaceId) remember(workspaceId);
    setOpen(false);
  };
  const state = data.approved ? 'approved' : data.draft ? 'draft' : 'none';

  return (
    <>
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-surface px-5 py-4">
        <p className="min-w-0 flex-1 text-body text-ink-secondary">{t(`card.${state}`)}</p>
        <Button asChild variant={state === 'approved' ? 'secondary' : 'primary'} className="min-h-touch">
          <Link href="/strategy">{t(`action.${state}`)}</Link>
        </Button>
      </div>
      <Dialog open={open} onOpenChange={(next) => (next ? setOpen(true) : close())} title={t('title')}>
        <div className="flex flex-col gap-4">
          <p className="text-body">{t('body')}</p>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="ghost" className="min-h-touch" onClick={close}>
              {t('later')}
            </Button>
            <Button
              className="min-h-touch"
              onClick={() => {
                close();
                router.push('/strategy');
              }}
            >
              {t('action.none')}
            </Button>
          </div>
        </div>
      </Dialog>
    </>
  );
}
