'use client';

import { useState, type FormEvent } from 'react';
import { useFormatter, useTranslations } from 'next-intl';
import { ticketReplySchema, type SupportThread } from '@marketpilot/contracts';
import { Alert, Button, Card, cn, Field, Textarea } from '@marketpilot/ui';
import { useCloseTicket, useReply } from './support-api';

export const STATUS_TONE = { open: 'warning', answered: 'success', closed: 'neutral' } as const;

interface ConversationProps {
  thread: SupportThread;
  // Whose eyes: the customer's own messages read "You", staff see who wrote what.
  viewer: 'customer' | 'staff';
}

export function Conversation({ thread, viewer }: ConversationProps) {
  const t = useTranslations('support');
  const format = useFormatter();
  const base = viewer === 'staff' ? 'staff/tickets' : 'tickets';
  const reply = useReply(base, thread.id);
  const close = useCloseTicket(base, thread.id);
  const [body, setBody] = useState('');
  const parsed = ticketReplySchema.safeParse({ body });

  const name = (author: 'customer' | 'staff') => {
    if (author === 'staff') return t('thread.team');
    return viewer === 'customer' ? t('thread.you') : t('staff.customer');
  };

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (parsed.success) reply.mutate(parsed.data.body, { onSuccess: () => setBody('') });
  }

  return (
    <div className="flex flex-col gap-4">
      <ul className="flex flex-col gap-3">
        {thread.messages.map((message) => (
          <li key={message.id}>
            <Card className={cn('flex flex-col gap-1', message.author === 'staff' && 'bg-accent-subtle')}>
              <p className="text-caption text-ink-secondary">
                <span className="font-semibold text-ink">{name(message.author)}</span>
                {' · '}
                {format.dateTime(new Date(message.createdAt), { dateStyle: 'medium', timeStyle: 'short' })}
              </p>
              <p className="whitespace-pre-wrap break-words text-body text-ink">{message.body}</p>
            </Card>
          </li>
        ))}
      </ul>

      {thread.status === 'closed' ? <p className="text-caption text-ink-secondary">{t('thread.closedHint')}</p> : null}
      {reply.isError || close.isError ? <Alert tone="danger">{t('sendError')}</Alert> : null}

      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        <Field label={viewer === 'staff' ? t('staff.reply') : t('thread.reply')}>
          <Textarea value={body} onChange={(event) => setBody(event.target.value)} maxLength={4000} />
        </Field>
        <div className="flex flex-wrap gap-2">
          <Button type="submit" disabled={!parsed.success} loading={reply.isPending}>
            {t('thread.send')}
          </Button>
          {thread.status !== 'closed' ? (
            <Button variant="secondary" loading={close.isPending} onClick={() => close.mutate()}>
              {t('thread.close')}
            </Button>
          ) : null}
        </div>
      </form>
    </div>
  );
}
