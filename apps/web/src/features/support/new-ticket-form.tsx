'use client';

import { useState, type FormEvent } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { createTicketSchema, supportCategorySchema, type SupportCategory } from '@marketpilot/contracts';
import { Alert, Button, Field, Input, Select, Textarea } from '@marketpilot/ui';
import { useCreateTicket } from './support-api';

export function NewTicketForm() {
  const t = useTranslations('support');
  const router = useRouter();
  const create = useCreateTicket();
  const [category, setCategory] = useState<SupportCategory>('question');
  const [subject, setSubject] = useState('');
  const [body, setBody] = useState('');
  const parsed = createTicketSchema.safeParse({ category, subject, body });

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (parsed.success) create.mutate(parsed.data, { onSuccess: (ticket) => router.push(`/help-desk/${ticket.id}`) });
  }

  return (
    <form onSubmit={onSubmit} className="flex flex-col gap-4">
      <Field label={t('new.category')}>
        <Select value={category} onChange={(event) => setCategory(supportCategorySchema.parse(event.target.value))}>
          {supportCategorySchema.options.map((option) => (
            <option key={option} value={option}>
              {t(`category.${option}`)}
            </option>
          ))}
        </Select>
      </Field>
      <Field label={t('new.subject')}>
        <Input value={subject} onChange={(event) => setSubject(event.target.value)} maxLength={120} />
      </Field>
      <Field label={t('new.body')}>
        <Textarea value={body} onChange={(event) => setBody(event.target.value)} rows={5} maxLength={4000} />
      </Field>
      {create.isError ? <Alert tone="danger">{t('sendError')}</Alert> : null}
      <div>
        <Button type="submit" disabled={!parsed.success} loading={create.isPending}>
          {t('new.send')}
        </Button>
      </div>
    </form>
  );
}
