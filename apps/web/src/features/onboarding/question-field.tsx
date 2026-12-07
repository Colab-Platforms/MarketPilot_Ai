import { useTranslations } from 'next-intl';
import type { QuestionDef } from '@marketpilot/contracts';
import { ChoiceCard, Field, FieldGroup, Input, Select, Textarea } from '@marketpilot/ui';
import { useOnboardingText } from './onboarding-text';

// Setup sizing: larger text and stronger borders, as in the approved design.
const controlClass = 'rounded-lg border-line-strong text-lead';

export type AnswerValue = string | string[];

interface QuestionFieldProps {
  question: QuestionDef;
  value: AnswerValue;
  error?: string;
  onChange: (value: AnswerValue) => void;
}

export function QuestionField({ question, value, error, onChange }: QuestionFieldProps) {
  const words = useOnboardingText();
  const t = useTranslations('onboarding.question');
  const text = typeof value === 'string' ? value : '';
  const label = words.questionLabel(question);
  const helper = words.questionHelper(question);
  const common = { label, helper, error, optional: !question.required };

  switch (question.kind) {
    case 'text':
    case 'tags':
    case 'money':
      return (
        <Field {...common}>
          <Input
            className={`h-control-lg pl-4 ${controlClass}`}
            value={text}
            maxLength={question.maxLength}
            inputMode={question.kind === 'money' ? 'numeric' : undefined}
            onChange={(event) => onChange(event.target.value)}
          />
        </Field>
      );
    case 'textarea':
      return (
        <Field {...common}>
          <Textarea
            className={`px-4 py-3 ${controlClass}`}
            value={text}
            maxLength={question.maxLength}
            onChange={(event) => onChange(event.target.value)}
          />
        </Field>
      );
    case 'select':
      return (
        <Field {...common}>
          <Select className={`h-control-lg pl-4 ${controlClass}`} value={text} onChange={(event) => onChange(event.target.value)}>
            <option value="">{t('choose')}</option>
            {question.options?.map((option) => (
              <option key={option.value} value={option.value}>
                {words.questionOption(question, option)}
              </option>
            ))}
          </Select>
        </Field>
      );
    case 'multiselect': {
      const selected = Array.isArray(value) ? value : [];
      return (
        <FieldGroup legend={label} helper={helper} error={error}>
          <div className="grid gap-3 md:grid-cols-3">
            {question.options?.map((option) => (
              <ChoiceCard
                key={option.value}
                type="checkbox"
                name={question.id}
                value={option.value}
                title={words.questionOption(question, option)}
                checked={selected.includes(option.value)}
                onChange={(event) =>
                  onChange(
                    event.target.checked
                      ? [...selected, option.value]
                      : selected.filter((item) => item !== option.value),
                  )
                }
              />
            ))}
          </div>
        </FieldGroup>
      );
    }
  }
}
