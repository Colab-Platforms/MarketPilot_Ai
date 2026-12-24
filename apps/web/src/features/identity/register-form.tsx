'use client';

import { useState, type FormEvent } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLocale, useTranslations } from 'next-intl';
import { useMutation } from '@tanstack/react-query';
import {
  authSessionResponseSchema,
  PASSWORD_MIN_LENGTH,
  registerSchema,
  toLocale,
  type Locale,
} from '@marketpilot/contracts';
import { Alert, Button, Field, Input, PasswordInput } from '@marketpilot/ui';
import { ApiError, apiRequest } from '@/lib/api-client';
import { useAuthStore } from '@/lib/auth-store';
import { useAuthText } from './auth-text';
import { entryButton, entryInput, entryTitle } from './entry-styles';
import { GoogleButton, OrDivider } from './google-button';
import { TermsNotice } from './terms-notice';

type FieldErrors = Partial<Record<'name' | 'email' | 'password', string>>;

export function RegisterForm() {
  const t = useTranslations('auth');
  const text = useAuthText();
  const locale = toLocale(useLocale());
  const router = useRouter();
  const setSession = useAuthStore((state) => state.setSession);
  const [errors, setErrors] = useState<FieldErrors>({});
  const [formError, setFormError] = useState<string | null>(null);

  const register = useMutation({
    mutationFn: async (input: { name: string; email: string; password: string; locale?: Locale }) =>
      authSessionResponseSchema.parse(
        await apiRequest('/auth/register', { method: 'POST', body: input, anonymous: true }),
      ),
    onSuccess: (session) => {
      setSession(session);
      router.replace(session.user.emailVerified ? '/onboarding' : '/verify-email');
    },
    onError: (error) => {
      if (error instanceof ApiError && Object.keys(error.fields).length > 0) {
        setErrors(Object.fromEntries(Object.entries(error.fields).map(([field, message]) => [field, text.error(message)])) as FieldErrors);
        return;
      }
      setFormError(error instanceof ApiError ? error.message : text.generic());
    },
  });

  function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setFormError(null);
    const data = new FormData(event.currentTarget);
    const parsed = registerSchema.safeParse({
      name: data.get('name'),
      email: data.get('email'),
      password: data.get('password'),
      locale,
    });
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
    register.mutate(parsed.data);
  }

  return (
    <form onSubmit={onSubmit} noValidate className="flex flex-col gap-5">
      <div className="flex flex-col gap-2">
        <h1 className={entryTitle}>{t('register.title')}</h1>
        <p className="text-balance text-lead text-ink-secondary">{t('register.subtitle')}</p>
      </div>

      {formError ? <Alert tone="danger">{formError}</Alert> : null}

      <Field label={t('register.name')} error={errors.name}>
        <Input name="name" autoComplete="name" autoFocus className={entryInput} />
      </Field>
      <Field label={t('register.email')} error={errors.email}>
        <Input name="email" type="email" autoComplete="email" inputMode="email" placeholder={t('register.emailPlaceholder')} className={entryInput} />
      </Field>
      <Field
        label={t('register.password')}
        helper={t('register.passwordHelper', { min: PASSWORD_MIN_LENGTH })}
        error={errors.password}
      >
        <PasswordInput name="password" autoComplete="new-password" className={entryInput} />
      </Field>

      <Button type="submit" size="lg" className={entryButton} loading={register.isPending}>
        {t('register.submit')}
      </Button>

      <OrDivider />
      <GoogleButton label={t('register.google')} className={entryButton} />
      <TermsNotice />

      <p className="text-center text-body text-ink-secondary">
        {t('register.haveAccount')}{' '}
        <Link href="/login" className="font-semibold text-accent underline underline-offset-2">
          {t('register.signInLink')}
        </Link>
      </p>
    </form>
  );
}
