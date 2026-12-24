'use client';

import Link from 'next/link';
import { useFormatter, useTranslations } from 'next-intl';
import { SUPPORT_REPLY_DAYS } from '@marketpilot/contracts';
import { Alert, Badge, Card, Skeleton } from '@marketpilot/ui';
import { PageHeader } from '@/components/page-header';
import { STATUS_TONE } from './conversation';
import { NewTicketForm } from './new-ticket-form';
import { useTickets } from './support-api';

export function HelpDesk() {
  const t = useTranslations('support');
  const format = useFormatter();
  const tickets = useTickets();

  return (
    <div className="mx-auto flex w-full max-w-content flex-col gap-6">
      <PageHeader title={t('title')} description={t('description', { days: SUPPORT_REPLY_DAYS })} size="large" />

      <Card className="flex flex-col gap-4">
        <h2 className="font-display text-heading font-bold">{t('new.title')}</h2>
        <NewTicketForm />
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="font-display text-heading font-bold">{t('list.title')}</h2>
        {tickets.isPending ? <Skeleton className="h-control w-full" /> : null}
        {tickets.isError ? <Alert tone="danger">{t('loadError')}</Alert> : null}
        {tickets.data?.length === 0 ? <p className="text-body text-ink-secondary">{t('list.empty')}</p> : null}
        <ul className="flex flex-col divide-y divide-line">
          {tickets.data?.map((ticket) => (
            <li key={ticket.id}>
              <Link href={`/help-desk/${ticket.id}`} className="flex min-h-touch flex-wrap items-center justify-between gap-2 py-3">
                <span className="min-w-0">
                  <span className="block truncate text-body font-semibold text-ink">{ticket.subject}</span>
                  <span className="text-caption text-ink-secondary">
                    {t(`category.${ticket.category}`)} · {t('list.updated', { date: format.dateTime(new Date(ticket.updatedAt), { dateStyle: 'medium' }) })}
                  </span>
                </span>
                <Badge tone={STATUS_TONE[ticket.status]}>{t(`status.${ticket.status}`)}</Badge>
              </Link>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}
