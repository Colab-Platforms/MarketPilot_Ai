'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { Alert, Button, Card, SegmentedControl, Skeleton } from '@marketpilot/ui';
import { AddAccount } from './add-account';
import { ComparisonTable } from './comparison-table';
import { PostingGrid } from './posting-grid';
import { useTracking } from './research-api';
import { TopPosts } from './top-posts';

type Window = '30' | '90';

export function TrackingSection({ canEdit }: { canEdit: boolean }) {
  const t = useTranslations('research');
  const [days, setDays] = useState<Window>('30');
  const query = useTracking(Number(days));

  if (query.isPending) {
    return (
      <Card className="flex flex-col gap-3" role="status" aria-live="polite">
        <span className="sr-only">{t('loading')}</span>
        <Skeleton className="h-control w-full" />
        <Skeleton className="h-control w-full" />
      </Card>
    );
  }
  if (query.isError) {
    return (
      <Alert tone="danger">
        {t('loadFailed')}{' '}
        <button type="button" className="underline underline-offset-2" onClick={() => void query.refetch()}>
          {t('retry')}
        </button>
      </Alert>
    );
  }

  const { instagramConnected, accounts, topPosts, postingGrid } = query.data;
  const tracked = accounts.filter((account) => !account.isOwn);

  return (
    <>
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-heading">{t('title')}</h2>
            <p className="text-caption text-ink-secondary">{t('source')}</p>
          </div>
          {tracked.length > 0 ? (
            <SegmentedControl<Window>
              label={t('window')}
              value={days}
              onChange={setDays}
              options={[
                { value: '30', label: t('days', { count: 30 }) },
                { value: '90', label: t('days', { count: 90 }) },
              ]}
            />
          ) : null}
        </div>
        {!instagramConnected ? (
          <div className="flex flex-col items-start gap-3">
            <p className="text-body text-ink-secondary">{t('connectBody')}</p>
            <Button asChild variant="secondary">
              <Link href="/settings#channels">{t('connect')}</Link>
            </Button>
          </div>
        ) : canEdit ? (
          <AddAccount tracked={accounts.map((account) => account.username)} />
        ) : null}
        {accounts.length > 0 ? (
          <ComparisonTable accounts={accounts} canEdit={canEdit} />
        ) : instagramConnected ? (
          <p className="text-body text-ink-secondary">{t('empty')}</p>
        ) : null}
      </Card>
      {tracked.length > 0 ? (
        <>
          <Card className="flex flex-col gap-3">
            <h2 className="text-heading">{t('posts.title')}</h2>
            <TopPosts posts={topPosts} />
          </Card>
          <Card className="flex flex-col gap-3">
            <div>
              <h2 className="text-heading">{t('times.title')}</h2>
              <p className="text-caption text-ink-secondary">{t('times.hint')}</p>
            </div>
            <PostingGrid grid={postingGrid} />
          </Card>
        </>
      ) : null}
    </>
  );
}
