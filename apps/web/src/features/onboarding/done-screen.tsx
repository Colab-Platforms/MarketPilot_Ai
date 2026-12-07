'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Check } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { Alert, Button, cn } from '@marketpilot/ui';
import { entryButton, entryTitle } from '@/features/identity/entry-styles';
import { ApiError } from '@/lib/api-client';
import { useCompleteOnboarding, useOnboarding } from './onboarding-api';
import { OnboardingError, OnboardingLoading } from './step-screen';

const NEXT_STEPS = [
  { id: 'connect', soon: true },
  { id: 'plan', soon: false },
  { id: 'approve', soon: false },
] as const;

export function DoneScreen() {
  const t = useTranslations('onboarding.done');
  const tChrome = useTranslations('onboarding.chrome');
  const router = useRouter();
  const query = useOnboarding();
  const complete = useCompleteOnboarding();
  const [error, setError] = useState<string | null>(null);
  const state = query.data;

  const incomplete = !state || state.steps.some((step) => !state.completedSteps.includes(step));
  useEffect(() => {
    if (!state) return;
    if (state.status === 'completed') router.replace('/home');
    else if (incomplete) router.replace('/onboarding');
  }, [state, incomplete, router]);

  if (query.isError) return <OnboardingError onRetry={() => void query.refetch()} />;
  if (!state || state.status === 'completed' || incomplete) return <OnboardingLoading />;

  function onFinish() {
    setError(null);
    complete.mutate(undefined, {
      onSuccess: () => router.replace('/home'),
      onError: (e) => setError(e instanceof ApiError ? e.message : tChrome('genericError')),
    });
  }

  return (
    <div className="mx-auto flex max-w-content flex-col">
      <span className="mb-6 flex size-16 items-center justify-center rounded-full bg-success-subtle text-success">
        <Check className="size-8" strokeWidth={2.4} aria-hidden="true" />
      </span>
      <h1 className={cn(entryTitle, 'text-display md:text-stat')}>{t('title', { name: state.brand.name })}</h1>
      <p className="mt-2 text-lead text-ink-secondary">
        {state.track === 'creator' ? t('hintCreator') : t('hintBrand')}
      </p>

      {error ? (
        <Alert tone="danger" className="mt-6">
          {error}
        </Alert>
      ) : null}

      <h2 className="mb-3 mt-8 text-title font-semibold">{t('threeSteps')}</h2>
      <ol className="m-0 flex list-none flex-col gap-3 p-0">
        {NEXT_STEPS.map((step, index) => (
          <li key={step.id} className="flex items-start gap-4 rounded-xl border border-line bg-surface p-5">
            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-subtle text-body font-bold">
              {index + 1}
            </span>
            <span className="flex flex-col gap-1">
              <span className="flex flex-wrap items-center gap-2">
                <span className="text-heading font-semibold">{t(`next.${step.id}.title`)}</span>
                {step.soon ? (
                  <span className="rounded-full bg-subtle px-2 text-caption font-medium text-ink-secondary">{t('next.connect.tag')}</span>
                ) : null}
              </span>
              <span className="text-body text-ink-secondary">{t(`next.${step.id}.description`)}</span>
            </span>
          </li>
        ))}
      </ol>

      <div className="mt-12 flex justify-end">
        <Button size="lg" className={cn(entryButton, 'px-6')} loading={complete.isPending} onClick={onFinish}>
          {t('go')}
        </Button>
      </div>
    </div>
  );
}
