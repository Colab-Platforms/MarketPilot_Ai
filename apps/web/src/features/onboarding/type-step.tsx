'use client';

import { useState } from 'react';
import { BriefcaseBusiness, Store, UserRound } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { type AccountType, type OnboardingState } from '@marketpilot/contracts';
import { ChoiceCard, FieldGroup } from '@marketpilot/ui';
import { StepFrame } from './step-frame';
import { useStepSubmit } from './use-step-submit';

const iconClass = 'size-6';

export function TypeStep({ state }: { state: OnboardingState }) {
  const t = useTranslations('onboarding.type');
  const alreadyChosen = state.completedSteps.includes('type');
  const [choice, setChoice] = useState<AccountType | null>(alreadyChosen ? state.track : null);
  const [error, setError] = useState<string | undefined>();
  const { submit, saving, formError } = useStepSubmit('type');

  function pick(value: AccountType) {
    setChoice(value);
    setError(undefined);
  }

  function onSubmit() {
    if (!choice) {
      setError(t('error'));
      return;
    }
    submit({ accountType: choice });
  }

  return (
    <StepFrame
      step="type"
      title={t('title')}
      description={t('description')}
      error={formError}
      saving={saving}
      onSubmit={onSubmit}
    >
      <FieldGroup legend={t('legend')} error={error}>
        <div className="flex flex-col gap-3">
          <ChoiceCard
            size="lg"
            type="radio"
            name="accountType"
            value="business"
            checked={choice === 'business'}
            onChange={() => pick('business')}
            icon={<Store className={iconClass} strokeWidth={1.8} aria-hidden="true" />}
            title={t('business.title')}
            description={t('business.description')}
          />
          <ChoiceCard
            size="lg"
            type="radio"
            name="accountType"
            value="creator"
            checked={choice === 'creator'}
            onChange={() => pick('creator')}
            icon={<UserRound className={iconClass} strokeWidth={1.8} aria-hidden="true" />}
            title={t('creator.title')}
            description={t('creator.description')}
          />
          <ChoiceCard
            size="lg"
            type="radio"
            name="accountType"
            value="agency"
            disabled
            icon={<BriefcaseBusiness className={iconClass} strokeWidth={1.8} aria-hidden="true" />}
            title={t('agency.title')}
            badge={<span className="rounded-full bg-subtle px-2 text-caption font-semibold text-ink-secondary">{t('agency.soon')}</span>}
            description={t('agency.description')}
          />
        </div>
      </FieldGroup>
    </StepFrame>
  );
}
