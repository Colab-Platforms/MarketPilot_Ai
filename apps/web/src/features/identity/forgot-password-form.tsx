'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useTranslations } from 'next-intl';
import { useMutation } from '@tanstack/react-query';
import {
  EMAIL_OTP_LENGTH,
  PASSWORD_MIN_LENGTH,
  forgotPasswordSchema,
  resetPasswordSchema,
  type ResetPasswordInput,
} from '@marketpilot/contracts';
import { Alert, Button, Field, Input, PasswordInput } from '@marketpilot/ui';
import { ApiError, apiRequest } from '@/lib/api-client';
import { useAuthText } from './auth-text';
import { entryButton, entryInput, entryTitle } from './entry-styles';

type FieldErrors = Partial<Record<keyof ResetPasswordInput, string>>;

export function ForgotPasswordForm() {
  const t = useTranslations('auth');
  const text = useAuthText();
  // Set once a code has been asked for; it moves the screen to the second step.
  const [email, setEmail] = useState<string | null>(null);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [notice, setNotice] = useState<{ tone: 'success' | 'danger'; text: string } | null>(null);
  const [done, setDone] = useState(false);

  function fieldErrors(issues: { path: (string | number)[]; message: string }[]): FieldErrors {
    const next: FieldErrors = {};
    for (const issue of issues) {
      const key = issue.path[0] as keyof FieldErrors;
      next[key] ??= text.error(issue.message);
    }
    return next;
  }

  function fail(error: unknown) {
    if (error instanceof ApiError && error.fields.code) {
      setErrors({ code: text.error(error.fields.code) });
      return;
    }
    setNotice({ tone: 'danger', text: error instanceof ApiError ? error.message : text.generic() });
  }

  const request = useMutation({
    mutationFn: (address: string) =>
      apiRequest('/auth/password/forgot', { method: 'POST', body: { email: address }, anonymous: true }),
    onSuccess: (_result, address) => {
      if (email) setNotice({ tone: 'success', text: t('forgot.resent') });
      setEmail(address);
    },
    onError: fail,
  });

  const reset = useMutation({
    mutationFn: (input: ResetPasswordInput) =>
      apiRequest('/auth/password/reset', { method: 'POST', body: input, anonymous: true }),
    onSuccess: () => setDone(true),
    onError: fail,
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setNotice(null);
    const data = new FormData(event.currentTarget);
    if (email) {
      const parsed = resetPasswordSchema.safeParse({ email, code: data.get('code'), password: data.get('password') });
      if (parsed.success) reset.mutate(parsed.data);
      setErrors(parsed.success ? {} : fieldErrors(parsed.error.issues));
      return;
    }
    const parsed = forgotPasswordSchema.safeParse({ email: data.get('email') });
    if (parsed.success) request.mutate(parsed.data.email);
    setErrors(parsed.success ? {} : fieldErrors(parsed.error.issues));
  }

  const backToLogin = (
    <Link href="/login" className="text-center text-body font-semibold text-accent underline underline-offset-2">
      {t('forgot.back')}
    </Link>
  );

  if (done) {
    return (
      <div className="flex flex-col gap-5">
        <h1 className={entryTitle}>{t('forgot.title')}</h1>
        <Alert tone="success">{t('forgot.done')}</Alert>
        {backToLogin}
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className={entryTitle}>{t('forgot.title')}</h1>
        <p className="text-balance text-lead text-ink-secondary">
          {email
            ? t.rich('forgot.sent', {
                email,
                length: EMAIL_OTP_LENGTH,
                b: (chunks) => <span className="text-ink">{chunks}</span>,
              })
            : t('forgot.subtitle')}
        </p>
      </div>

      {notice ? <Alert tone={notice.tone}>{notice.text}</Alert> : null}

      {email ? (
        <>
          <Field key="code" label={t('forgot.code')} error={errors.code}>
            <Input name="code" inputMode="numeric" autoComplete="one-time-code" maxLength={EMAIL_OTP_LENGTH} autoFocus className={entryInput} />
          </Field>
          <Field key="password" label={t('forgot.password')} helper={t('register.passwordHelper', { min: PASSWORD_MIN_LENGTH })} error={errors.password}>
            <PasswordInput name="password" autoComplete="new-password" className={entryInput} />
          </Field>
        </>
      ) : (
        <Field key="email" label={t('login.email')} error={errors.email}>
          <Input name="email" type="email" autoComplete="email" inputMode="email" placeholder={t('login.emailPlaceholder')} autoFocus className={entryInput} />
        </Field>
      )}

      <Button type="submit" size="lg" className={entryButton} loading={email ? reset.isPending : request.isPending}>
        {email ? t('forgot.submit') : t('forgot.send')}
      </Button>

      {email ? (
        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="ghost" loading={request.isPending} onClick={() => request.mutate(email)}>
            {t('forgot.resend')}
          </Button>
          <Button
            variant="ghost"
            onClick={() => {
              setEmail(null);
              setErrors({});
              setNotice(null);
            }}
          >
            {t('forgot.change')}
          </Button>
        </div>
      ) : null}
      {backToLogin}
    </form>
  );
}
