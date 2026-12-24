'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { SUPPORT_REPLY_DAYS, supportStatusSchema, type StaffTicket, type SupportStatus } from '@marketpilot/contracts';
import { Alert, Badge, Card, Field, Select, Skeleton } from '@marketpilot/ui';
import { PageHeader } from '@/components/page-header';
import { Conversation, STATUS_TONE } from './conversation';
import { useStaffThread, useStaffTickets, useSupportAccess } from './support-api';

export function SupportInbox({ ticketId }: { ticketId?: string }) {
  const t = useTranslations('support');
  const access = useSupportAccess();
  const [status, setStatus] = useState<SupportStatus>('open');
  const staff = access.data?.staff === true;
  const tickets = useStaffTickets(status, staff);

  if (access.isPending) return <Skeleton className="h-32 w-full" />;
  if (!staff) return <Alert tone="info">{t('staff.noAccess')}</Alert>;

  return (
    <div className="mx-auto flex w-full max-w-content flex-col gap-4">
      <PageHeader title={t('staff.title')} description={t('staff.description', { days: SUPPORT_REPLY_DAYS })} />
      {ticketId ? (
        <>
          <Link href="/admin/support" className="text-body font-semibold text-accent underline underline-offset-2">
            {t('thread.back')}
          </Link>
          <StaffThreadView id={ticketId} />
        </>
      ) : (
        <>
          <Field label={t('staff.filter')}>
            <Select value={status} onChange={(event) => setStatus(supportStatusSchema.parse(event.target.value))}>
              {supportStatusSchema.options.map((option) => (
                <option key={option} value={option}>
                  {t(`status.${option}`)}
                </option>
              ))}
            </Select>
          </Field>
          {tickets.isPending ? <Skeleton className="h-control w-full" /> : null}
          {tickets.isError ? <Alert tone="danger">{t('loadError')}</Alert> : null}
          {tickets.data?.length === 0 ? <p className="text-body text-ink-secondary">{t('staff.empty')}</p> : null}
          <ul className="flex flex-col gap-3">
            {tickets.data?.map((ticket) => (
              <li key={ticket.id}>
                <InboxRow ticket={ticket} />
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function InboxRow({ ticket }: { ticket: StaffTicket }) {
  const t = useTranslations('support');
  const format = useFormatter();
  const due = ticket.replyDueAt ? new Date(ticket.replyDueAt) : null;
  const overdue = due !== null && due.getTime() < Date.now();

  return (
    <Link href={`/admin/support?ticket=${ticket.id}`} className="block">
      <Card className="flex flex-wrap items-center justify-between gap-2">
        <span className="min-w-0">
          <span className="block truncate text-body font-semibold text-ink">{ticket.subject}</span>
          <span className="block truncate text-caption text-ink-secondary">
            {t(`category.${ticket.category}`)} · {t('staff.from', { name: ticket.customerName, email: ticket.customerEmail })}
          </span>
        </span>
        {due ? (
          <Badge tone={overdue ? 'danger' : 'warning'}>
            {t(overdue ? 'staff.overdue' : 'staff.due', { date: format.dateTime(due, { dateStyle: 'medium' }) })}
          </Badge>
        ) : (
          <Badge tone={STATUS_TONE[ticket.status]}>{t(`status.${ticket.status}`)}</Badge>
        )}
      </Card>
    </Link>
  );
}

function StaffThreadView({ id }: { id: string }) {
  const t = useTranslations('support');
  const thread = useStaffThread(id);

  if (thread.isPending) return <Skeleton className="h-32 w-full" />;
  if (thread.isError) return <Alert tone="danger">{t('loadError')}</Alert>;

  return (
    <div className="flex flex-col gap-4">
      <div>
        <h2 className="font-display text-heading font-bold">{thread.data.subject}</h2>
        <p className="text-caption text-ink-secondary">
          {t('staff.from', { name: thread.data.customerName, email: thread.data.customerEmail })}
        </p>
      </div>
      <Conversation thread={thread.data} viewer="staff" />
    </div>
  );
}
