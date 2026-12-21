'use client';

import { useState } from 'react';
import { Facebook, Instagram, MessageCircle, ShieldCheck } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { CHANNELS, CUSTOMER_REACH, questionStepSchema, type OnboardingState } from '@marketpilot/contracts';
import { ChoiceCard, FieldGroup, Input, PillToggle, SegmentedControl } from '@marketpilot/ui';
import { useOnboardingText } from './onboarding-text';
import { BUDGET_CHIPS, GOAL_VALUES } from './setup-copy';
import { StepFrame } from './step-frame';
import { useStepSubmit } from './use-step-submit';

const channelIcons: Record<string, typeof Instagram> = { instagram: Instagram, facebook: Facebook, whatsapp: MessageCircle };

type Budget = (typeof BUDGET_CHIPS)[number]['value'];

interface Saved {
  primary_objective?: string;
  secondary_objectives?: string[];
  customer_reach?: string;
  preferred_channels?: string[];
  monthly_budget?: number;
}

function budgetChipFor(amount: number | undefined): Budget | null {
  if (amount === undefined) return null;
  return BUDGET_CHIPS.find((chip) => chip.amount === amount)?.value ?? 'custom';
}

export function GoalsStep({ state }: { state: OnboardingState }) {
  const saved = (state.answers.goals ?? {}) as Saved;
  const track = state.track;
  const t = useTranslations('onboarding.goals');
  const tc = useTranslations('onboarding.chrome');
  const words = useOnboardingText();
  const goals: readonly string[] = GOAL_VALUES[track];
  // GOAL_VALUES only lists goals that exist for the track, so the key is always in the catalog.
  const card = (value: string, field: 'title' | 'description') => t(`cards.${track}.${value}.${field}` as 'cards.business.leads.title');
  const { submit, saving, fieldErrors, setFieldErrors, formError } = useStepSubmit('goals');
  // The first chosen goal is the main one; the rest are saved as secondary objectives.
  const [selectedGoals, setSelectedGoals] = useState<string[]>(() => {
    const main = saved.primary_objective ?? state.known.primaryObjective;
    return main ? [main, ...(saved.secondary_objectives ?? [])] : [];
  });
  const [reach, setReach] = useState(saved.customer_reach ?? 'local');
  const [channels, setChannels] = useState<string[]>(saved.preferred_channels ?? []);
  const [budget, setBudget] = useState<Budget | null>(budgetChipFor(saved.monthly_budget));
  const [customAmount, setCustomAmount] = useState(
    budgetChipFor(saved.monthly_budget) === 'custom' ? String(saved.monthly_budget ?? '') : '',
  );

  const clear = (key: string) => setFieldErrors(({ [key]: _cleared, ...rest }) => rest);

  function onSubmit() {
    const errors: Record<string, string> = {};
    let monthlyBudget: number | undefined;
    if (budget === 'custom') {
      const text = customAmount.replace(/[,\s₹]/g, '');
      if (!/^\d+$/.test(text)) errors.monthly_budget = t('budgetError');
      else monthlyBudget = Number(text);
    } else if (budget) {
      monthlyBudget = BUDGET_CHIPS.find((chip) => chip.value === budget)?.amount ?? undefined;
    }
    const [mainGoal, ...otherGoals] = selectedGoals;
    const answers: Record<string, unknown> = {
      primary_objective: mainGoal ?? '',
      ...(otherGoals.length > 0 && { secondary_objectives: otherGoals }),
      customer_reach: reach,
      preferred_channels: channels,
      ...(monthlyBudget !== undefined && { monthly_budget: monthlyBudget }),
    };
    const parsed = questionStepSchema('goals', track).safeParse(answers);
    if (!parsed.success) for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= words.error(issue.message);
    setFieldErrors(errors);
    if (Object.keys(errors).length === 0) submit(answers);
  }

  return (
    <StepFrame
      step="goals"
      title={track === 'business' ? t('titleBusiness') : t('titleCreator')}
      description={t('description')}
      error={formError}
      saving={saving}
      submitLabel={tc('finish')}
      onSubmit={onSubmit}
    >
      <FieldGroup legend={t('mainGoal')} error={fieldErrors.primary_objective}>
        <div className="grid gap-3 md:grid-cols-2">
          {goals.map((value) => (
            <ChoiceCard
              key={value}
              size="lg"
              type="checkbox"
              name="goal"
              value={value}
              checked={selectedGoals.includes(value)}
              onChange={() => {
                setSelectedGoals((current) => (current.includes(value) ? current.filter((g) => g !== value) : [...current, value]));
                clear('primary_objective');
              }}
              title={card(value, 'title')}
              description={card(value, 'description')}
            />
          ))}
        </div>
      </FieldGroup>

      <FieldGroup legend={track === 'business' ? t('reachBusiness') : t('reachCreator')} error={fieldErrors.customer_reach}>
        <SegmentedControl
          label={t('reachAria')}
          options={CUSTOMER_REACH.map((o) => ({ value: o.value, label: words.option('reach', o) }))}
          value={reach}
          onChange={setReach}
          className="grid h-auto w-full grid-cols-2 rounded-lg p-1 md:grid-cols-4 [&>button]:min-h-touch [&>button]:rounded-md [&>button]:text-body [&>button]:font-semibold"
        />
        <p className="text-body text-ink-tertiary">{t(`reachHelp.${reach as 'local'}`)}</p>
      </FieldGroup>

      <FieldGroup legend={t('channels')} error={fieldErrors.preferred_channels}>
        <div className="grid gap-3 md:grid-cols-3">
          {CHANNELS.map((channel) => {
            const Icon = channelIcons[channel.value] ?? MessageCircle;
            return (
              <ChoiceCard
                key={channel.value}
                type="checkbox"
                name="channels"
                value={channel.value}
                checked={channels.includes(channel.value)}
                onChange={() => {
                  setChannels((current) =>
                    current.includes(channel.value) ? current.filter((c) => c !== channel.value) : [...current, channel.value],
                  );
                  clear('preferred_channels');
                }}
                icon={<Icon className="size-5" strokeWidth={2} aria-hidden="true" />}
                title={channel.label}
                className="items-center rounded-lg border-line-strong text-heading"
              />
            );
          })}
        </div>
        <p className="text-body text-ink-tertiary">{t('channelsSoon')}</p>
      </FieldGroup>

      <FieldGroup legend={t('budget')} error={fieldErrors.monthly_budget}>
        <PillToggle
          label={t('budgetAria')}
          layout="chips"
          options={BUDGET_CHIPS.map((chip) => ({ value: chip.value, label: t(`budgetChips.${chip.value}`) }))}
          value={budget}
          onChange={(value) => {
            setBudget(value);
            clear('monthly_budget');
          }}
        />
        {budget === 'custom' ? (
          <div className="flex h-control-lg max-w-xs items-center overflow-hidden rounded-lg border border-line-strong bg-surface focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 focus-within:ring-offset-canvas">
            <span className="flex h-full items-center border-r border-line px-4 text-lead font-semibold">₹</span>
            <Input
              aria-label={t('budgetRupees')}
              inputMode="numeric"
              value={customAmount}
              onChange={(event) => {
                setCustomAmount(event.target.value);
                clear('monthly_budget');
              }}
              placeholder="10,000"
              className="h-full rounded-none border-0 text-lead tabular-nums focus-visible:ring-0"
            />
          </div>
        ) : null}
        <p className="flex items-start gap-3 rounded-lg bg-subtle p-4 text-body text-ink-secondary">
          <ShieldCheck className="mt-0.5 size-5 shrink-0" strokeWidth={2} aria-hidden="true" />
          {t('budgetNote')}
        </p>
      </FieldGroup>
    </StepFrame>
  );
}
