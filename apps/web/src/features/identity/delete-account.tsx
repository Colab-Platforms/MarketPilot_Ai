'use client';

import { useState, type FormEvent } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslations } from 'next-intl';
import { deleteAccountSchema, EMAIL_OTP_LENGTH } from '@marketpilot/contracts';
import { Alert, Button, Dialog, Field, Input } from '@marketpilot/ui';
import { ApiError, apiRequest } from '@/lib/api-client';

export function DeleteAccount({ email, isOwner }: { email: string; isOwner: boolean }) {
  const t = useTranslations('settings.deleteAccount');
  const [open, setOpen] = useState(false);
  const [code, setCode] = useState('');
  const send = useMutation({
    mutationFn: () => apiRequest<void>('/account/deletion/code', { method: 'POST' }),
    onSuccess: () => setOpen(true),
  });
  const remove = useMutation({
    mutationFn: (value: string) => apiRequest<void>('/account/deletion', { method: 'POST', body: { code: value } }),
    // A full page load drops everything held in memory about the deleted account.
    onSuccess: () => window.location.assign('/data-deletion?account=deleted'),
  });

  if (!isOwner) return <p className="text-body text-ink-secondary">{t('ownerOnly')}</p>;

  const parsed = deleteAccountSchema.safeParse({ code });
  const failure = (error: Error | null) => (error instanceof ApiError ? error.message : error ? t('error') : undefined);

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    if (parsed.success) remove.mutate(parsed.data.code);
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-body text-ink-secondary">{t('removes')}</p>
      <p className="text-body text-ink-secondary">{t('keeps')}</p>
      <p className="text-body text-ink-secondary">{t('restore')}</p>
      <p className="text-body font-semibold text-ink">{t('noRefund')}</p>
      {send.isError ? <Alert tone="danger">{failure(send.error)}</Alert> : null}
      <div>
        <Button variant="danger" loading={send.isPending} onClick={() => send.mutate()}>
          {t('start')}
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen} title={t('dialogTitle')} description={t('dialogDescription', { email })}>
        <form onSubmit={onSubmit} className="flex flex-col gap-4">
          <Field label={t('code')} error={failure(remove.error)}>
            <Input
              value={code}
              onChange={(event) => setCode(event.target.value)}
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={EMAIL_OTP_LENGTH}
            />
          </Field>
          <div className="flex flex-wrap justify-end gap-2">
            <Button variant="secondary" onClick={() => setOpen(false)}>
              {t('cancel')}
            </Button>
            <Button type="submit" variant="danger" disabled={!parsed.success} loading={remove.isPending}>
              {t('confirm')}
            </Button>
          </div>
        </form>
      </Dialog>
    </div>
  );
}
