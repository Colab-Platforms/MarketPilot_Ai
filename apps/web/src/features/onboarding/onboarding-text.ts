'use client';

import { useTranslations } from 'next-intl';
import type { QuestionDef, QuestionOption } from '@marketpilot/contracts';

// Which option list a question draws from, so its choices translate by value.
const OPTION_GROUP: Record<string, string> = {
  business_category: 'categories',
  tone_of_voice: 'tones',
  primary_objective: 'objectives',
  customer_reach: 'reach',
  business_model: 'operatingModel',
  creator_type: 'creatorType',
  preferred_channels: 'channels',
};

// Messages written in packages/contracts, shown to the owner as they are.
const MESSAGE_KEYS: Record<string, string> = {
  'Enter a name': 'enterName',
  'Enter a valid website address': 'validWebsite',
  'Enter a valid link': 'validLink',
  'Pick a language': 'pickLanguage',
  'Pick up to 3': 'pickUpTo3',
  'This is required': 'required',
  'Choose one': 'chooseOne',
  'Choose from the options shown': 'chooseFromShown',
  'Choose at least one': 'chooseAtLeastOne',
};

type Lookup = { (key: string): string; has(key: string): boolean };

// Contract labels are the English fallback: a question or option with no entry in the
// catalog still shows, so a new question never breaks the Hindi screen.
export function useOnboardingText() {
  const t = useTranslations('onboarding') as unknown as Lookup;
  const text = (key: string, fallback: string) => (t.has(key) ? t(key) : fallback);

  return {
    option: (group: string, option: QuestionOption) => text(`options.${group}.${option.value}`, option.label),
    optionLabel: (group: string, options: readonly QuestionOption[], value: unknown): string | undefined => {
      const found = typeof value === 'string' ? options.find((o) => o.value === value) : undefined;
      return found ? text(`options.${group}.${found.value}`, found.label) : undefined;
    },
    questionLabel: (question: QuestionDef) => text(`questions.${question.id}.label`, question.label),
    questionHelper: (question: QuestionDef) =>
      question.helper ? text(`questions.${question.id}.helper`, question.helper) : undefined,
    questionOption: (question: QuestionDef, option: QuestionOption) =>
      text(`options.${OPTION_GROUP[question.id] ?? question.id}.${option.value}`, option.label),
    error: (message: string) => {
      const key = MESSAGE_KEYS[message];
      return key ? t(`validation.${key}`) : message;
    },
  };
}
