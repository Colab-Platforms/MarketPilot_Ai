'use client';

import { useState, type KeyboardEvent } from 'react';
import { Check, X } from 'lucide-react';
import { useTranslations } from 'next-intl';
import { LANGUAGES, questionsFor, questionStepSchema, type OnboardingState } from '@marketpilot/contracts';
import { ChoiceCard, FieldGroup, cn } from '@marketpilot/ui';
import { useOnboardingText } from './onboarding-text';
import { QuestionField, type AnswerValue } from './question-field';
import { AVOID_SUGGESTIONS, TONE_VALUES } from './setup-copy';
import { StepFrame } from './step-frame';
import { useStepSubmit } from './use-step-submit';
import { VoicePreview } from './voice-preview';

const MAX_LANGUAGES = 3;
const pill = 'flex min-h-touch items-center gap-2 rounded-full px-4 text-body font-semibold transition-colors duration-fast ease-standard focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2 focus-visible:ring-offset-canvas';

type Saved = Record<string, unknown> & { postLanguages?: string[]; topics_to_avoid?: string[]; tone_of_voice?: string; secondary_tones?: string[] };

export function VoiceStep({ state }: { state: OnboardingState }) {
  const t = useTranslations('onboarding.voice');
  const words = useOnboardingText();
  const saved = (state.answers.about ?? {}) as Saved;
  const track = state.track;
  const { submit, saving, fieldErrors, setFieldErrors, formError } = useStepSubmit('about');
  // Required "what you do" questions show only when the website did not already answer them.
  const required = questionsFor('about', track).filter((q) => q.required);
  const toAsk = required.filter((q) => !state.known[q.field]);
  const [basics, setBasics] = useState<Record<string, AnswerValue>>(() =>
    Object.fromEntries(required.map((q) => [q.id, String(saved[q.id] ?? state.known[q.field] ?? '')])),
  );
  const [languages, setLanguages] = useState<string[]>(saved.postLanguages ?? [state.brand.language]);
  // The first chosen tone is the main one; the rest are saved as secondary tones.
  const [tones, setTones] = useState<string[]>(() => {
    const main = saved.tone_of_voice ?? state.known.toneOfVoice ?? TONE_VALUES[0];
    return [main, ...(saved.secondary_tones ?? [])];
  });
  const [avoid, setAvoid] = useState<string[]>(saved.topics_to_avoid ?? []);
  const [avoidDraft, setAvoidDraft] = useState('');
  const [languageError, setLanguageError] = useState<string>();

  const previewTone = TONE_VALUES.find((value) => value === tones[0]) ?? TONE_VALUES[0];

  function toggleTone(value: string) {
    setTones((current) => (current.includes(value) ? current.filter((x) => x !== value) : [...current, value]));
  }

  function toggleLanguage(value: string) {
    setLanguageError(undefined);
    setLanguages((current) =>
      current.includes(value) ? current.filter((l) => l !== value) : current.length < MAX_LANGUAGES ? [...current, value] : current,
    );
  }

  function addAvoid(word: string) {
    const clean = word.trim();
    if (clean && !avoid.some((a) => a.toLowerCase() === clean.toLowerCase())) setAvoid((current) => [...current, clean].slice(0, 20));
    setAvoidDraft('');
  }

  function onAvoidKey(event: KeyboardEvent<HTMLInputElement>) {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault();
      addAvoid(avoidDraft);
    }
  }

  function onSubmit() {
    const [mainTone, ...otherTones] = tones;
    const answers: Record<string, unknown> = { ...basics, tone_of_voice: mainTone };
    if (otherTones.length > 0) answers.secondary_tones = otherTones;
    if (avoid.length > 0) answers.topics_to_avoid = avoid;
    const parsed = questionStepSchema('about', track).safeParse(answers);
    const errors: Record<string, string> = {};
    if (!parsed.success) for (const issue of parsed.error.issues) errors[String(issue.path[0])] ??= words.error(issue.message);
    setFieldErrors(errors);
    if (languages.length === 0) {
      setLanguageError(t('languageError'));
      return;
    }
    if (Object.keys(errors).length === 0) submit({ ...answers, postLanguages: languages });
  }

  const previewCard = (
    <VoicePreview
      brandName={state.brand.name}
      headline={t(`tones.${track}.${previewTone}.headline`)}
      caption={t(`tones.${track}.${previewTone}.caption`)}
    />
  );

  return (
    <StepFrame
      step="about"
      title={t('title')}
      description={t('description')}
      error={formError}
      saving={saving}
      onSubmit={onSubmit}
      aside={previewCard}
    >
      {toAsk.length > 0 ? (
        <div className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5">
          <h2 className="text-heading font-semibold">{track === 'business' ? t('firstBusiness') : t('firstCreator')}</h2>
          {toAsk.map((question) => (
            <QuestionField
              key={question.id}
              question={question}
              value={basics[question.id] ?? ''}
              error={fieldErrors[question.id]}
              onChange={(next) => {
                setBasics((current) => ({ ...current, [question.id]: next }));
                setFieldErrors(({ [question.id]: _cleared, ...rest }) => rest);
              }}
            />
          ))}
        </div>
      ) : null}

      <FieldGroup legend={t('languageLegend')} helper={t('languageHelper')} error={languageError}>
        <div className="flex flex-wrap gap-2">
          {LANGUAGES.map((language) => {
            const on = languages.includes(language.value);
            const main = languages[0] === language.value;
            return (
              <button
                key={language.value}
                type="button"
                aria-pressed={on}
                onClick={() => toggleLanguage(language.value)}
                className={cn(pill, on ? 'bg-ink text-surface' : 'border border-line-strong bg-surface text-ink hover:bg-subtle')}
              >
                {on ? <Check className="size-4" strokeWidth={2.6} aria-hidden="true" /> : null}
                {words.option('languages', language)}
                {main ? <span className="rounded-full bg-highlight px-2 text-caption font-medium text-highlight-on">{t('main')}</span> : null}
              </button>
            );
          })}
        </div>
      </FieldGroup>

      <FieldGroup legend={t('toneLegend')} error={fieldErrors.tone_of_voice}>
        <div className="grid gap-3 md:grid-cols-2">
          {TONE_VALUES.map((value) => (
            <ChoiceCard
              key={value}
              size="lg"
              type="checkbox"
              name="tone"
              value={value}
              checked={tones.includes(value)}
              onChange={() => toggleTone(value)}
              title={t(`tones.${track}.${value}.title`)}
              description={t(`tones.${track}.${value}.sample`)}
            />
          ))}
        </div>
      </FieldGroup>

      <div className="lg:hidden">{previewCard}</div>

      <FieldGroup legend={t('avoidLegend')} error={fieldErrors.topics_to_avoid}>
        <div className="flex min-h-touch flex-wrap items-center gap-2 rounded-lg border border-line-strong bg-surface px-2 py-1 focus-within:ring-2 focus-within:ring-accent focus-within:ring-offset-2 focus-within:ring-offset-canvas">
          {avoid.map((word) => (
            <span key={word} className="inline-flex items-center rounded-full bg-subtle pl-3 text-body">
              {word}
              <button
                type="button"
                onClick={() => setAvoid((current) => current.filter((w) => w !== word))}
                aria-label={t('remove', { word })}
                className="flex min-h-touch w-8 items-center justify-center rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
              >
                <X className="size-4" strokeWidth={2.4} aria-hidden="true" />
              </button>
            </span>
          ))}
          <input
            aria-label={t('avoidAria')}
            value={avoidDraft}
            onChange={(event) => setAvoidDraft(event.target.value)}
            onKeyDown={onAvoidKey}
            onBlur={() => addAvoid(avoidDraft)}
            placeholder={t('avoidPlaceholder')}
            className="h-control min-w-0 flex-1 bg-transparent px-2 text-lead outline-none placeholder:text-ink-tertiary"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-body text-ink-tertiary">{t('common')}</span>
          {AVOID_SUGGESTIONS.map((key) => ({ key, word: t(`avoid.${key}`) }))
            .filter(({ word }) => !avoid.includes(word))
            .map(({ key, word }) => (
            <button
              key={key}
              type="button"
              onClick={() => addAvoid(word)}
              className="min-h-touch rounded-full border border-dashed border-line-strong px-3 text-body font-medium hover:bg-subtle focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
            >
              + {word}
            </button>
          ))}
        </div>
      </FieldGroup>
    </StepFrame>
  );
}
