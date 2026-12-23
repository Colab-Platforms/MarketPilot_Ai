'use client';

import { useState } from 'react';
import { useTranslations } from 'next-intl';
import { Facebook, Instagram } from 'lucide-react';
import type { Connection } from '@marketpilot/contracts';
import { Alert, Badge, Button, ConfirmDialog, Skeleton } from '@marketpilot/ui';
import { useConnections, useDeleteMetaData, useDisconnect, useStartMetaConnect } from './connections-api';

const RESULT_TONE = { connected: 'success', cancelled: 'info', no_pages: 'warning', unavailable: 'warning', failed: 'danger' } as const;

type MetaResult = keyof typeof RESULT_TONE;

const isMetaResult = (value: string | undefined): value is MetaResult => value !== undefined && value in RESULT_TONE;

function ConnectionRow({ connection, canManage, onRemove }: { connection: Connection; canManage: boolean; onRemove: () => void }) {
  const t = useTranslations('settings.channels');
  const Icon = connection.platform === 'instagram' ? Instagram : Facebook;
  return (
    <li className="flex items-center gap-3 border-t border-line py-3 first:border-t-0 first:pt-0">
      <span className="flex size-8 items-center justify-center rounded-sm bg-subtle text-ink-secondary">
        <Icon className="size-4" strokeWidth={1.5} aria-hidden="true" />
      </span>
      <span className="min-w-0 flex-1">
        <span className="block truncate text-label text-ink">{connection.name}</span>
        <span className="block truncate text-caption text-ink-secondary">
          {connection.username ? `@${connection.username}` : t(`platform.${connection.platform}`)}
        </span>
      </span>
      {connection.status === 'connected' ? <Badge tone="success">{t('connected')}</Badge> : <Badge tone="warning">{t('needsReconnect')}</Badge>}
      {canManage ? (
        <Button variant="ghost" size="sm" onClick={onRemove}>
          {t('disconnect')}
        </Button>
      ) : null}
    </li>
  );
}

export function ChannelsPanel({ result, canManage }: { result: string | undefined; canManage: boolean }) {
  const t = useTranslations('settings.channels');
  const connections = useConnections();
  const start = useStartMetaConnect();
  const disconnect = useDisconnect();
  const deleteData = useDeleteMetaData();
  const [removing, setRemoving] = useState<Connection | null>(null);
  const [deleting, setDeleting] = useState(false);

  if (connections.isPending) return <Skeleton className="h-16 w-full" />;
  if (connections.isError) {
    return (
      <Alert tone="danger" title={t('loadError')}>
        <Button variant="secondary" size="sm" onClick={() => void connections.refetch()}>
          {t('retry')}
        </Button>
      </Alert>
    );
  }

  const { available, connections: accounts } = connections.data;
  return (
    <div className="flex flex-col gap-4">
      {isMetaResult(result) ? <Alert tone={RESULT_TONE[result]}>{t(`result.${result}`)}</Alert> : null}
      {deleteData.isSuccess ? (
        <Alert tone="success">{t('deleteData.done', { connections: deleteData.data.connectionsRemoved, metrics: deleteData.data.metricsRemoved })}</Alert>
      ) : null}
      {start.isError || disconnect.isError || deleteData.isError ? <Alert tone="danger">{t('actionError')}</Alert> : null}

      {accounts.length > 0 ? (
        <ul className="flex flex-col">
          {accounts.map((connection) => (
            <ConnectionRow key={connection.id} connection={connection} canManage={canManage} onRemove={() => setRemoving(connection)} />
          ))}
        </ul>
      ) : (
        <p className="text-body text-ink-secondary">{t('empty')}</p>
      )}

      {available ? (
        canManage ? (
          <div>
            <Button variant={accounts.length > 0 ? 'secondary' : 'primary'} loading={start.isPending} onClick={() => start.mutate()}>
              {accounts.length > 0 ? t('reconnect') : t('connect')}
            </Button>
          </div>
        ) : (
          <p className="text-caption text-ink-secondary">{t('askAdmin')}</p>
        )
      ) : (
        <Alert tone="warning">{t('notSetUp')}</Alert>
      )}

      {canManage && accounts.length > 0 ? (
        <div className="flex flex-col items-start gap-2 border-t border-line pt-4">
          <p className="text-caption text-ink-secondary">{t('deleteData.hint')}</p>
          <Button variant="ghost" size="sm" onClick={() => setDeleting(true)}>
            {t('deleteData.button')}
          </Button>
        </div>
      ) : null}

      <ConfirmDialog
        open={deleting}
        onOpenChange={setDeleting}
        title={t('deleteData.title')}
        description={t('deleteData.description')}
        confirmLabel={t('deleteData.confirm')}
        tone="danger"
        onConfirm={() => deleteData.mutate()}
      />

      <ConfirmDialog
        open={removing !== null}
        onOpenChange={(open) => !open && setRemoving(null)}
        title={t('confirm.title', { name: removing?.name ?? '' })}
        description={t('confirm.description')}
        confirmLabel={t('disconnect')}
        tone="danger"
        onConfirm={() => removing && disconnect.mutate(removing.id)}
      />
    </div>
  );
}
