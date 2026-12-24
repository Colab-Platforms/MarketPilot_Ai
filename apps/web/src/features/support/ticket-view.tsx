'use client';

import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { Alert, Badge, Skeleton } from '@marketpilot/ui';
import { PageHeader } from '@/components/page-header';
import { Conversation, STATUS_TONE } from './conversation';
import { useThread } from './support-api';

export function TicketView({ id }: { id: string }) {
  const t = useTranslations('support');
  const format = useFormatter();
  const thread = useThread(id);

  return (
    <div className="mx-auto flex w-full max-w-content flex-col gap-4">
      <Link href="/help-desk" className="text-body font-semibold text-accent underline underline-offset-2">
        {t('thread.back')}
      </Link>
      {thread.isPending ? <Skeleton className="h-32 w-full" /> : null}
      {thread.isError ? <Alert tone="danger">{t('loadError')}</Alert> : null}
      {thread.data ? (
        <>
          <PageHeader
            title={thread.data.subject}
            description={
              thread.data.replyDueAt
                ? t('thread.replyDue', { date: format.dateTime(new Date(thread.data.replyDueAt), { dateStyle: 'medium' }) })
                : undefined
            }
            actions={<Badge tone={STATUS_TONE[thread.data.status]}>{t(`status.${thread.data.status}`)}</Badge>}
          />
          <Conversation thread={thread.data} viewer="customer" />
        </>
      ) : null}
    </div>
  );
}
