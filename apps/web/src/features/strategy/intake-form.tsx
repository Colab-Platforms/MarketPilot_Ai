'use client';

import { useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import {
  CHANNELS,
  CUSTOMER_REACH,
  MAX_PIECES_PER_WEEK,
  OBJECTIVES,
  POSTING_FREQUENCIES,
  TONES,
  strategyIntakeSchema,
  type PillarNeed,
  type QuestionOption,
  type StrategyIntake,
  type StrategyIntakeResponse,
} from '@marketpilot/contracts';
import { Alert, Button, Card, Checkbox, Field, FieldGroup, Input, Select, Textarea } from '@marketpilot/ui';
import { useOnboardingText } from '@/features/onboarding/onboarding-text';
import { WEEKDAYS } from './strategy-text';

// Reviews are asked for as text, so they are not a tick box.
const PROVIDABLE: PillarNeed[] = ['product_photos', 'on_camera', 'behind_the_scenes'];

const toggled = <T,>(list: T[], value: T) => (list.includes(value) ? list.filter((v) => v !== value) : [...list, value]);
const count = (value: string) => (value.trim() === '' ? null : Number(value));
const split = (value: string) =>
  value
    .split(',')
    .map((v) => v.trim())
    .filter(Boolean);

function CheckRow({ label, checked, onChange }: { label: string; checked: boolean; onChange: () => void }) {
  return (
    <label className="flex min-h-touch cursor-pointer items-center gap-2 text-body">
      <Checkbox checked={checked} onChange={onChange} />
      {label}
    </label>
  );
}

interface IntakeFormProps {
  known: StrategyIntakeResponse['intake'];
  submitting: boolean;
  error: string | null;
  onSubmit: (intake: StrategyIntake) => void;
  onCancel?: () => void;
}

export function IntakeForm({ known, submitting, error, onSubmit, onCancel }: IntakeFormProps) {
  const t = useTranslations('strategy.form');
  const words = useOnboardingText();
  const [form, setForm] = useState({
    primaryObjective: known.primaryObjective ?? '',
    secondaryObjectives: known.secondaryObjectives ?? [],
    audienceSummary: known.audienceSummary ?? '',
    customerReach: known.customerReach ?? '',
    preferredChannels: known.preferredChannels ?? ['instagram'],
    toneOfVoice: known.toneOfVoice ?? '',
    topicsToAvoid: (known.topicsToAvoid ?? []).join(', '),
    instagramUrl: known.instagramUrl ?? '',
    facebookUrl: known.facebookUrl ?? '',
    instagramFollowers: known.instagramFollowers?.toString() ?? '',
    facebookFollowers: known.facebookFollowers?.toString() ?? '',
    postingFrequency: known.postingFrequency ?? 'rarely',
    whatWorked: known.whatWorked ?? '',
    canProvide: known.canProvide ?? [],
    reviews: known.reviews ?? '',
    postsPerWeek: known.postsPerWeek?.toString() ?? '4',
    postingDays: known.postingDays ?? [1, 3, 5, 6],
  });
  const [invalid, setInvalid] = useState<Record<string, boolean>>({});
  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) => {
    setForm((current) => ({ ...current, [key]: value }));
    setInvalid((current) => ({ ...current, [key]: false }));
  };
  const fieldError = (key: string) => (invalid[key] ? t(`errors.${key as 'primaryObjective'}`) : undefined);
  const options = (group: string, list: readonly QuestionOption[]) =>
    list.map((o) => (
      <option key={o.value} value={o.value}>
        {words.option(group, o)}
      </option>
    ));

  function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = strategyIntakeSchema.safeParse({
      ...form,
      customerReach: form.customerReach || null,
      toneOfVoice: form.toneOfVoice || null,
      topicsToAvoid: split(form.topicsToAvoid),
      instagramFollowers: count(form.instagramFollowers),
      facebookFollowers: count(form.facebookFollowers),
      postsPerWeek: Number(form.postsPerWeek),
    });
    if (parsed.success) return onSubmit(parsed.data);
    setInvalid(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), true])));
  }

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" noValidate>
      <Card className="flex flex-col gap-4">
        <h2 className="text-heading">{t('goals')}</h2>
        <Field label={t('primaryObjective')} error={fieldError('primaryObjective')}>
          <Select value={form.primaryObjective} onChange={(e) => set('primaryObjective', e.target.value)}>
            <option value="">{t('choose')}</option>
            {options('objectives', OBJECTIVES)}
          </Select>
        </Field>
        <FieldGroup legend={t('secondaryObjectives')}>
          <div className="grid gap-x-4 md:grid-cols-2">
            {OBJECTIVES.filter((o) => o.value !== form.primaryObjective).map((o) => (
              <CheckRow
                key={o.value}
                label={words.option('objectives', o)}
                checked={form.secondaryObjectives.includes(o.value)}
                onChange={() => set('secondaryObjectives', toggled(form.secondaryObjectives, o.value))}
              />
            ))}
          </div>
        </FieldGroup>
        <Field label={t('audience')} optional error={fieldError('audienceSummary')}>
          <Textarea value={form.audienceSummary} maxLength={400} onChange={(e) => set('audienceSummary', e.target.value)} />
        </Field>
        <div className="grid gap-4 md:grid-cols-2">
          <Field label={t('reach')} optional>
            <Select value={form.customerReach} onChange={(e) => set('customerReach', e.target.value)}>
              <option value="">{t('choose')}</option>
              {options('reach', CUSTOMER_REACH)}
            </Select>
          </Field>
          <Field label={t('tone')} optional>
            <Select value={form.toneOfVoice} onChange={(e) => set('toneOfVoice', e.target.value)}>
              <option value="">{t('choose')}</option>
              {options('tones', TONES)}
            </Select>
          </Field>
        </div>
        <Field label={t('avoid')} helper={t('commas')} optional error={fieldError('topicsToAvoid')}>
          <Input value={form.topicsToAvoid} onChange={(e) => set('topicsToAvoid', e.target.value)} />
        </Field>
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-heading">{t('today')}</h2>
        <FieldGroup legend={t('channels')} error={fieldError('preferredChannels')}>
          <div className="flex flex-wrap gap-x-6">
            {CHANNELS.map((channel) => (
              <CheckRow
                key={channel.value}
                label={channel.label}
                checked={form.preferredChannels.includes(channel.value)}
                onChange={() => set('preferredChannels', toggled(form.preferredChannels, channel.value))}
              />
            ))}
          </div>
        </FieldGroup>
        {(['instagram', 'facebook'] as const).map((platform) => (
          <div key={platform} className="grid gap-4 md:grid-cols-2">
            <Field label={t(`${platform}Url`)} optional>
              <Input type="url" value={form[`${platform}Url`]} onChange={(e) => set(`${platform}Url`, e.target.value)} />
            </Field>
            <Field label={t(`${platform}Followers`)} optional error={fieldError(`${platform}Followers`)}>
              <Input
                type="number"
                inputMode="numeric"
                min={0}
                value={form[`${platform}Followers`]}
                onChange={(e) => set(`${platform}Followers`, e.target.value)}
              />
            </Field>
          </div>
        ))}
        <Field label={t('frequency')}>
          <Select value={form.postingFrequency} onChange={(e) => set('postingFrequency', e.target.value as typeof form.postingFrequency)}>
            {POSTING_FREQUENCIES.map((value) => (
              <option key={value} value={value}>
                {t(`frequencies.${value}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('whatWorked')} optional>
          <Textarea value={form.whatWorked} maxLength={600} onChange={(e) => set('whatWorked', e.target.value)} />
        </Field>
      </Card>

      <Card className="flex flex-col gap-4">
        <h2 className="text-heading">{t('capacity')}</h2>
        <FieldGroup legend={t('canProvide')}>
          {PROVIDABLE.map((need) => (
            <CheckRow
              key={need}
              label={t(`provide.${need as 'on_camera'}`)}
              checked={form.canProvide.includes(need)}
              onChange={() => set('canProvide', toggled(form.canProvide, need))}
            />
          ))}
        </FieldGroup>
        <Field label={t('reviews')} helper={t('reviewsHelper')} optional>
          <Textarea value={form.reviews} maxLength={1500} onChange={(e) => set('reviews', e.target.value)} />
        </Field>
        <Field label={t('postsPerWeek')} error={fieldError('postsPerWeek')}>
          <Input
            type="number"
            inputMode="numeric"
            min={1}
            max={MAX_PIECES_PER_WEEK}
            value={form.postsPerWeek}
            onChange={(e) => set('postsPerWeek', e.target.value)}
          />
        </Field>
        <FieldGroup legend={t('postingDays')} error={fieldError('postingDays')}>
          <div className="flex flex-wrap gap-x-4">
            {WEEKDAYS.map((day) => (
              <CheckRow
                key={day}
                label={t(`days.${day}`)}
                checked={form.postingDays.includes(day)}
                onChange={() => set('postingDays', toggled(form.postingDays, day))}
              />
            ))}
          </div>
        </FieldGroup>
      </Card>

      {Object.values(invalid).some(Boolean) ? <Alert tone="danger">{t('checkFields')}</Alert> : null}
      {error ? <Alert tone="danger">{error}</Alert> : null}
      <div className="flex flex-wrap justify-end gap-2">
        {onCancel ? (
          <Button type="button" variant="ghost" className="min-h-touch" onClick={onCancel}>
            {t('cancel')}
          </Button>
        ) : null}
        <Button type="submit" className="min-h-touch" loading={submitting}>
          {t('submit')}
        </Button>
      </div>
    </form>
  );
}
