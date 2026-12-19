'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { enterpriseInquirySchema } from '@marketpilot/contracts';
import { Alert, Button, Field, Input, Textarea } from '@marketpilot/ui';
import { ApiError, apiRequest } from '@/lib/api-client';

type FieldName = 'name' | 'email' | 'phone' | 'company' | 'teamSize' | 'message';

// The enterprise plan is sold by a conversation: the form is stored and emailed to sales.
export function EnterpriseForm() {
  const t = useTranslations('billing.enterprise');
  const [errors, setErrors] = useState<Partial<Record<FieldName, string>>>({});
  const [failure, setFailure] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sent, setSent] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const raw = Object.fromEntries(new FormData(event.currentTarget).entries());
    const parsed = enterpriseInquirySchema.safeParse({ ...raw, teamSize: raw.teamSize || undefined, message: raw.message || undefined });
    if (!parsed.success) {
      const next: Partial<Record<FieldName, string>> = {};
      for (const issue of parsed.error.issues) next[issue.path[0] as FieldName] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setFailure(null);
    setSending(true);
    try {
      await apiRequest('/billing/enterprise', { method: 'POST', body: parsed.data, anonymous: true });
      setSent(true);
    } catch (caught) {
      setFailure(caught instanceof ApiError ? caught.message : t('failed'));
    } finally {
      setSending(false);
    }
  }

  if (sent) return <Alert tone="success">{t('thanks')}</Alert>;

  return (
    <form onSubmit={(event) => void submit(event)} noValidate className="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <Field label={t('name')} error={errors.name}>
        <Input name="name" autoComplete="name" required />
      </Field>
      <Field label={t('email')} error={errors.email}>
        <Input name="email" type="email" autoComplete="email" required />
      </Field>
      <Field label={t('phone')} error={errors.phone}>
        <Input name="phone" type="tel" autoComplete="tel" required />
      </Field>
      <Field label={t('company')} error={errors.company}>
        <Input name="company" autoComplete="organization" required />
      </Field>
      <Field label={t('teamSize')} helper={t('teamSizeHelper')}>
        <Input name="teamSize" />
      </Field>
      <Field label={t('message')} error={errors.message} className="sm:col-span-2">
        <Textarea name="message" rows={4} />
      </Field>
      {failure ? <Alert tone="danger" className="sm:col-span-2">{failure}</Alert> : null}
      <Button type="submit" loading={sending} className="sm:col-span-2 sm:justify-self-start">
        {sending ? t('sending') : t('submit')}
      </Button>
    </form>
  );
}
