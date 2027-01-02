'use client';

import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { RefreshCw, Trash2 } from 'lucide-react';
import type { TrackedAccount } from '@marketpilot/contracts';
import { Avatar, Badge, Button, ConfirmDialog } from '@marketpilot/ui';
import { useRefreshAccount, useStopTracking } from './research-api';

const COLUMNS = ['followers', 'gained', 'engagement', 'perWeek', 'likes', 'comments', 'mix'] as const;

export function ComparisonTable({ accounts, canEdit }: { accounts: TrackedAccount[]; canEdit: boolean }) {
  const t = useTranslations('research.table');
  const format = useFormatter();
  const refresh = useRefreshAccount();
  const stop = useStopTracking();
  const [stopping, setStopping] = useState<TrackedAccount | null>(null);
  const number = (value: number | null) => (value === null ? '–' : format.number(value));
  const cell = (account: TrackedAccount, column: (typeof COLUMNS)[number]) => {
    if (column === 'followers') return number(account.followers);
    if (column === 'gained') return number(account.followersGained);
    if (column === 'engagement') return account.engagementRate === null ? '–' : `${number(account.engagementRate)}%`;
    if (column === 'perWeek') return number(account.postsPerWeek);
    if (column === 'likes') return number(account.averageLikes);
    if (column === 'comments') return number(account.averageComments);
    return t('mixValue', account.formats);
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-left text-body">
        <caption className="sr-only">{t('caption')}</caption>
        <thead>
          <tr className="border-b border-line text-caption text-ink-secondary">
            <th scope="col" className="py-2 pr-4 font-normal">
              {t('account')}
            </th>
            {COLUMNS.map((column) => (
              <th key={column} scope="col" className="whitespace-nowrap px-3 py-2 font-normal">
                {t(column)}
              </th>
            ))}
            {canEdit ? (
              <th scope="col">
                <span className="sr-only">{t('actions')}</span>
              </th>
            ) : null}
          </tr>
        </thead>
        <tbody>
          {accounts.map((account) => (
            <tr key={account.id} className="border-b border-line">
              <th scope="row" className="py-3 pr-4 font-normal">
                <div className="flex items-center gap-2">
                  <Avatar name={account.name ?? account.username} imageUrl={account.pictureUrl} size="sm" />
                  <div>
                    <p className="whitespace-nowrap text-label text-ink">
                      @{account.username} {account.isOwn ? <Badge tone="accent">{t('you')}</Badge> : null}
                    </p>
                    <p className={account.error ? 'text-caption text-danger' : 'text-caption text-ink-secondary'}>
                      {account.error ??
                        (account.checkedAt
                          ? t('checked', { date: format.dateTime(new Date(account.checkedAt), { dateStyle: 'medium' }) })
                          : t('neverChecked'))}
                    </p>
                  </div>
                </div>
              </th>
              {COLUMNS.map((column) => (
                <td key={column} className="whitespace-nowrap px-3 py-3 text-ink">
                  {cell(account, column)}
                </td>
              ))}
              {canEdit ? (
                <td className="whitespace-nowrap py-3 text-right">
                  <Button
                    variant="ghost"
                    size="sm"
                    aria-label={t('refresh', { username: account.username })}
                    loading={refresh.isPending && refresh.variables === account.id}
                    onClick={() => refresh.mutate(account.id)}
                  >
                    <RefreshCw className="size-4" strokeWidth={1.5} aria-hidden="true" />
                  </Button>
                  {account.isOwn ? null : (
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={t('stop', { username: account.username })}
                      onClick={() => setStopping(account)}
                    >
                      <Trash2 className="size-4" strokeWidth={1.5} aria-hidden="true" />
                    </Button>
                  )}
                </td>
              ) : null}
            </tr>
          ))}
        </tbody>
      </table>
      <ConfirmDialog
        open={stopping !== null}
        onOpenChange={(open) => (open ? null : setStopping(null))}
        title={t('stopTitle', { username: stopping?.username ?? '' })}
        description={t('stopDescription')}
        confirmLabel={t('stopConfirm')}
        tone="danger"
        onConfirm={() => {
          if (stopping) stop.mutate(stopping.id);
          setStopping(null);
        }}
      />
    </div>
  );
}
