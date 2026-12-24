'use client';

import { useTranslations } from 'next-intl';
import { EMAIL_OTP_LENGTH, PASSWORD_MIN_LENGTH } from '@marketpilot/contracts';

type Lookup = (key: string, values?: Record<string, string | number>) => string;

// Messages written in packages/contracts and the API, shown to the visitor as they are.
// Anything not listed here passes through unchanged.
export function useAuthText() {
  const t = useTranslations('auth') as unknown as Lookup;
  const known: Record<string, string> = {
    'Enter your name': t('validation.enterName'),
    'Enter a valid email address': t('validation.validEmail'),
    'Enter your password': t('validation.enterPassword'),
    [`Use at least ${PASSWORD_MIN_LENGTH} characters`]: t('validation.passwordMin', { min: PASSWORD_MIN_LENGTH }),
    [`Enter the ${EMAIL_OTP_LENGTH}-digit code`]: t('validation.codeDigits', { length: EMAIL_OTP_LENGTH }),
    'This email is already registered': t('validation.emailTaken'),
    'That code is incorrect or has expired': t('validation.codeInvalid'),
  };
  return {
    error: (message: string) => known[message] ?? message,
    generic: () => t('generic'),
  };
}
