'use client';

import { useEffect, useRef, useState } from 'react';
import { useTranslations } from 'next-intl';
import type { Asset } from '@marketpilot/contracts';
import { Alert, Button } from '@marketpilot/ui';
import { useAssets } from '@/features/library/library-api';
import { useCanvaSessions, useCreateCanvaDesign, useDisconnectCanva, useOpenCanvaSession, useSaveCanvaEdit } from './canva-api';
import { canvaErrorFor, type CanvaErrorKey } from './canva-errors';
import { listenForCanvaReturn, type CanvaResult } from './canva-popup';
import { useCanvaConnect } from './use-canva-connect';

type NoticeKey = 'popupBlocked' | 'returnFailed' | 'saved' | 'autoSaved' | 'returnEditExpired' | 'returnEditFailed';
type Notice = { key: NoticeKey; problem: boolean } | { error: CanvaErrorKey } | { message: string };

interface CanvaEditActionsProps {
  // The library picture being edited. The original is only read: Canva works on a new design.
  assetId: string;
  onSaved(asset: Asset): void;
}

// The Canva actions for one picture, in the order a user takes them: connect (first time), edit, then save the edited
// image to the post. Reopen and disconnect are plain labelled buttons. The original picture is never changed.
export function CanvaEditActions({ assetId, onSaved }: CanvaEditActionsProps) {
  const t = useTranslations('canva');
  const canva = useCanvaConnect();
  const connected = canva.status.data?.status === 'connected';
  const available = canva.status.data?.available ?? true;
  const sessions = useCanvaSessions(connected);
  const create = useCreateCanvaDesign();
  const open = useOpenCanvaSession();
  const save = useSaveCanvaEdit();
  const disconnect = useDisconnectCanva();
  const library = useAssets({ kind: null, source: null });
  const [notice, setNotice] = useState<Notice | null>(null);

  const session = sessions.data?.items.find((item) => item.assetId === assetId && item.status !== 'removed') ?? null;
  const editing = session?.status === 'active';
  const working = create.isPending || open.isPending || save.isPending || canva.busy || disconnect.isPending;

  const fail = (error: unknown) => {
    const found = canvaErrorFor(error);
    setNotice('key' in found ? { error: found.key } : { message: found.message });
  };

  const connectNow = async () => {
    try {
      if (!(await canva.start())) setNotice({ key: 'popupBlocked', problem: true });
    } catch (error) {
      fail(error);
    }
  };

  // Opened on the click, so the browser allows it. The address is filled in when the request returns.
  const editInCanva = async () => {
    setNotice(null);
    if (!connected) return connectNow();
    const tab = window.open('', '_blank');
    if (!tab) return setNotice({ key: 'popupBlocked', problem: true });
    try {
      const result = await create.mutateAsync({ assetId, idempotencyKey: crypto.randomUUID() });
      tab.location.href = result.editUrl;
    } catch (error) {
      tab.close();
      fail(error);
    }
  };

  const reopen = async () => {
    if (!session) return;
    setNotice(null);
    const tab = window.open('', '_blank');
    if (!tab) return setNotice({ key: 'popupBlocked', problem: true });
    try {
      const result = await open.mutateAsync(session.id);
      tab.location.href = result.editUrl;
    } catch (error) {
      tab.close();
      fail(error);
    }
  };

  const saveEdit = async () => {
    if (!session) return;
    setNotice(null);
    try {
      const result = await save.mutateAsync(session.id);
      onSaved(result.asset);
      setNotice({ key: 'saved', problem: false });
    } catch (error) {
      fail(error);
    }
  };

  // Canva's Return button brings the edited design back. The API has already saved it, so this only reads the new
  // picture and hands it to the post. Only the picture whose session is active reacts.
  const completeAutomaticSave = async (sessionId: string) => {
    try {
      const refreshed = await sessions.refetch();
      const savedId = refreshed.data?.items.find((item) => item.id === sessionId)?.resultAssetId ?? null;
      if (!savedId) return setNotice({ key: 'returnEditFailed', problem: true });
      const fresh = await library.refetch();
      const asset = fresh.data?.pages.flatMap((page) => page.assets).find((item) => item.id === savedId);
      if (!asset) return setNotice({ key: 'returnEditFailed', problem: true });
      onSaved(asset);
      setNotice({ key: 'autoSaved', problem: false });
    } catch (error) {
      fail(error);
    }
  };

  const onCanvaReturn = (result: CanvaResult, sessionId?: string) => {
    if (result === 'edited') {
      if (sessionId && sessionId === session?.id) void completeAutomaticSave(sessionId);
      return;
    }
    if (result !== 'edit-expired' && result !== 'edit-failed') return;
    if (!editing) return;
    setNotice({ key: result === 'edit-expired' ? 'returnEditExpired' : 'returnEditFailed', problem: true });
  };
  const onReturnRef = useRef(onCanvaReturn);
  useEffect(() => {
    onReturnRef.current = onCanvaReturn;
  });
  useEffect(() => listenForCanvaReturn((result, sessionId) => onReturnRef.current(result, sessionId)), []);

  const disconnectNow = async () => {
    setNotice(null);
    try {
      await disconnect.mutateAsync();
    } catch (error) {
      fail(error);
    }
  };

  // Only a failed connection is shown after the popup closes. A success needs no message.
  const popupNotice: Notice | null = canva.result === 'failed' ? { key: 'returnFailed', problem: true } : null;
  const shown = notice ?? popupNotice;

  const errorText = (key: CanvaErrorKey) => {
    switch (key) {
      case 'reconnect':
        return t('errorReconnect');
      case 'noAccess':
        return t('errorNoAccess');
      case 'gone':
        return t('errorGone');
      case 'rate':
        return t('errorRate');
      case 'unavailable':
        return t('errorUnavailable');
      case 'generic':
        return t('errorGeneric');
    }
  };

  const noticeText = (current: Notice) => {
    if ('error' in current) return errorText(current.error);
    if ('message' in current) return current.message;
    return t(current.key);
  };

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-2">
        {connected ? (
          <span className="inline-flex items-center gap-1.5 text-caption text-success">
            <svg aria-hidden viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" className="size-3.5">
              <path d="m5 12 5 5 9-10" />
            </svg>
            {t('connected')}
          </span>
        ) : (
          <span className="text-caption text-ink-secondary">{t('notConnected')}</span>
        )}
        {connected ? (
          <Button type="button" variant="ghost" size="sm" disabled={working} onClick={() => void disconnectNow()}>
            {t('disconnect')}
          </Button>
        ) : null}
      </div>

      {available ? (
        <Button type="button" variant="primary" size="md" className="w-full" disabled={working} onClick={() => void editInCanva()}>
          <img src="/brand/canva/canva-button-icon.svg" alt="" width={20} height={20} className="size-5 shrink-0" />
          {create.isPending || canva.busy ? t('opening') : t('edit')}
        </Button>
      ) : null}

      {editing ? (
        <div className="flex flex-col gap-2 rounded-lg border border-line bg-subtle p-3">
          <p className="text-caption text-ink-secondary">{t('readyToSave')}</p>
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="primary" size="sm" disabled={working} onClick={() => void saveEdit()}>
              {save.isPending ? t('saving') : t('save')}
            </Button>
            <Button type="button" variant="ghost" size="sm" disabled={working} onClick={() => void reopen()}>
              {t('reopen')}
            </Button>
          </div>
        </div>
      ) : null}

      {shown ? (
        <Alert tone={'problem' in shown && !shown.problem ? 'info' : 'danger'}>{noticeText(shown)}</Alert>
      ) : null}
      {session?.status === 'unavailable' ? <p className="text-caption text-ink-secondary">{t('sessionUnavailable')}</p> : null}
    </div>
  );
}
