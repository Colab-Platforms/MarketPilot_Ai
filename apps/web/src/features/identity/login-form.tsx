'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useTranslations } from 'next-intl';
import { useMutation } from '@tanstack/react-query';
import { authSessionResponseSchema, loginSchema } from '@marketpilot/contracts';
import { Alert, Button, Field, Input, PasswordInput } from '@marketpilot/ui';
import { ApiError, apiRequest } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';
import { useAuthText } from './auth-text';
import { entryButton, entryInput, entryTitle } from './entry-styles';
import { GoogleButton, OrDivider, isGoogleError } from './google-button';
import { TermsNotice } from './terms-notice';

type FieldErrors = Partial<Record<'email' | 'password', string>>;

export function LoginForm({ googleError }: { googleError?: string }) {
  const t = useTranslations('auth');
  const text = useAuthText();
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(
    googleError ? t(`google.${isGoogleError(googleError) ? googleError : 'failed'}`) : null,
  );

  const login = useMutation({
    mutationFn: async (input: { email: string; password: string }) =>
      authSessionResponseSchema.parse(
        await apiRequest('/auth/login', { method: 'POST', body: input, anonymous: true }),
      ),
    onSuccess: (session) => {
      setSession(session);
      router.replace(session.user.emailVerified ? '/onboarding' : '/verify-email');
    },
    onError: (error) =>
      setFormError(error instanceof ApiError ? error.message : text.generic()),
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const data = new FormData(event.currentTarget);
    const parsed = loginSchema.safeParse({ email: data.get('email'), password: data.get('password') });
    if (!parsed.success) {
      const next: FieldErrors = {};
      for (const issue of parsed.error.issues) {
        const key = issue.path[0] as keyof FieldErrors;
        next[key] ??= text.error(issue.message);
      }
      setErrors(next);
      return;
    }
    setErrors({});
    login.mutate(parsed.data);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className={entryTitle}>{t('login.title')}</h1>
        <p className="text-balance text-lead text-ink-secondary">{t('login.subtitle')}</p>
      </div>

      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      <Field label={t('login.email')} error={errors.email}>
        <Input name="email" type="email" autoComplete="email" inputMode="email" placeholder={t('login.emailPlaceholder')} autoFocus className={entryInput} />
      </Field>
      <Field label={t('login.password')} error={errors.password}>
        <PasswordInput name="password" autoComplete="current-password" className={entryInput} />
      </Field>
      <Link href="/forgot-password" className="self-end text-body font-semibold text-accent underline underline-offset-2">
        {t('login.forgot')}
      </Link>

      <Button type="submit" size="lg" className={entryButton} loading={login.isPending}>
        {t('login.submit')}
      </Button>

      <OrDivider />
      <GoogleButton label={t('login.google')} className={entryButton} />
      <TermsNotice />

      <p className="text-center text-body text-ink-secondary">
        {t('login.newHere')}{' '}
        <Link href="/register" className="font-semibold text-accent underline underline-offset-2">
          {t('login.createLink')}
        </Link>
      </p>
    </form>
  );
}
