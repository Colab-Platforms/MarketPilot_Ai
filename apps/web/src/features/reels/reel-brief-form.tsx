'use client';

import { useEffect, useState } from 'react';
import { useTranslations } from 'next-intl';
import { Clock, Languages, NotebookPen, Package, PenLine, Target, Users } from 'lucide-react';
import {
  REEL_AUDIENCE_MAX_CHARS,
  REEL_GOALS,
  REEL_LANGUAGES,
  REEL_LENGTHS,
  REEL_NOTES_MAX_CHARS,
  type CreateReelInput,
  type ReelGoal,
  type ReelLanguage,
  type ReelList,
  type ReelPrefill,
} from '@marketpilot/contracts';
import { Alert, Button, Field, Textarea } from '@marketpilot/ui';
import {
  ChoiceList,
  SettingRow,
  SettingsGroup,
  SettingsPanel,
} from '@/features/studio/settings-panel';
import { IdeaSeedNote, type IdeaSeed } from '@/features/studio/idea-seed';
import type { OfferingChoice } from '@/features/studio/use-offerings';


type RowId = 'product' | 'goal' | 'length' | 'language' | 'audience' | 'notes';

interface ReelBriefFormProps {
  offerings: OfferingChoice[];
  defaults: ReelList['defaults'];
  submitting: boolean;
  error: string | null;
  fieldErrors: Record<string, string>;
  onSubmit: (body: CreateReelInput) => void;
  // A daily idea the owner chose; its settings replace the current ones.
  seed?: (IdeaSeed<ReelPrefill> & { ideaId: string }) | null;
  onClearSeed?: () => void;
}

export function ReelBriefForm({
  offerings,
  defaults,
  submitting,
  error,
  fieldErrors,
  onSubmit,
  seed = null,
  onClearSeed,
}: ReelBriefFormProps) {
  const t = useTranslations('reels.brief');
  const tr = useTranslations('reels');
  const goalItems = REEL_GOALS.map((g) => ({
    value: g.value,
    label: tr(`goals.${g.value}.label`),
    hint: tr(`goals.${g.value}.hint`),
  }));
  const languageItems = REEL_LANGUAGES.map((l) => ({
    value: l.value,
    label: tr(`languages.${l.value}`),
    hint: t('languageHint'),
  }));
  const lengthItems = REEL_LENGTHS.map((s) => ({
    value: String(s) as `${typeof s}`,
    label: t('seconds', { count: s }),
    hint: t(`lengthHint.${s}`),
  }));
  const [open, setOpen] = useState<RowId | null>(null);
  const [productId, setProductId] = useState(offerings[0]?.id ?? '');
  const [goal, setGoal] = useState<ReelGoal>('awareness');
  const [length, setLength] = useState<'15' | '30'>('15');
  const [language, setLanguage] = useState<ReelLanguage>(defaults.language);
  const [audience, setAudience] = useState('');
  const [notes, setNotes] = useState('');
  const toggle = (id: RowId) => setOpen((current) => (current === id ? null : id));
<<<<<<< Updated upstream
  const offering = offerings.find((o) => o.id === productId);
=======
  const product = products.find((p) => p.id === productId);
  const selectedIdea = seed && (!seed.prefill.productId || seed.prefill.productId === productId) ? seed : null;
>>>>>>> Stashed changes

  // Using an idea replaces the settings with its own. A brand idea names nothing, so the
  // current choice stays. Only a new seed applies, so a refetch never overwrites edits.
  const offeringIds = offerings.map((o) => o.id).join(',');
  useEffect(() => {
    if (!seed) return;
    const idea = seed.prefill;
    setGoal(idea.goal);
    setLength(String(idea.lengthSeconds) as '15' | '30');
    if (idea.language) setLanguage(idea.language);
    setNotes(idea.notes);
    if (idea.productId && offeringIds.split(',').includes(idea.productId))
      setProductId(idea.productId);
    setOpen('notes');
  }, [seed?.id]);

  function reset() {
    setProductId(offerings[0]?.id ?? '');
    setGoal('awareness');
    setLength('15');
    setLanguage(defaults.language);
    setAudience('');
    setNotes('');
    setOpen(null);
    onClearSeed?.();
  }

  function submit() {
    if (!productId) return;
    onSubmit({
      productId,
      ...(selectedIdea && { dailyIdeaId: selectedIdea.ideaId }),
      goal,
      lengthSeconds: Number(length) as 15 | 30,
      language,
      audience: audience.trim() || null,
      notes: notes.trim() || null,
    });
  }

  return (
    <SettingsPanel
      title={t('title')}
      description={t(selectedIdea ? 'storyboardDescription' : 'description')}
      onReset={reset}
      onSubmit={submit}
      note={t('note')}
      action={
        <>
          {error ? <Alert tone="danger">{error}</Alert> : null}
          <Button
            type="submit"
            size="lg"
            loading={submitting}
            disabled={!productId}
            className="w-full"
          >
            <PenLine className="size-5" strokeWidth={2} aria-hidden="true" />
            {t(selectedIdea ? 'writeStoryboard' : 'write')}
          </Button>
        </>
      }
    >
      {seed ? <IdeaSeedNote title={seed.title} onClear={onClearSeed} /> : null}
      <SettingsGroup label={t('basics')}>
        <SettingRow
          icon={Package}
          label={t('product')}
          value={offering?.name ?? t('pickProduct')}
          error={fieldErrors.productId}
          open={open === 'product'}
          onToggle={() => toggle('product')}
          floating
        >
          <ChoiceList
            label={t('product')}
            value={productId}
            onChange={(id) => {
              setProductId(id);
              setOpen(null);
            }}
            items={offerings.map((o) => ({
              value: o.id,
              label: o.name,
              hint: o.kind === 'service' ? t('service') : (o.category ?? undefined),
            }))}
          />
        </SettingRow>
        <SettingRow
          icon={Target}
          label={t('goal')}
          value={tr(`goals.${goal}.label`)}
          open={open === 'goal'}
          onToggle={() => toggle('goal')}
        >
          <ChoiceList label={t('goal')} items={goalItems} value={goal} onChange={setGoal} />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup label={t('format')}>
        <SettingRow
          icon={Clock}
          label={t('length')}
          value={t('seconds', { count: Number(length) })}
          open={open === 'length'}
          onToggle={() => toggle('length')}
        >
          <ChoiceList label={t('length')} items={lengthItems} value={length} onChange={setLength} />
        </SettingRow>
        <SettingRow
          icon={Languages}
          label={t('language')}
          value={tr(`languages.${language}`)}
          open={open === 'language'}
          onToggle={() => toggle('language')}
        >
          <ChoiceList
            label={t('language')}
            items={languageItems}
            value={language}
            onChange={setLanguage}
          />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup label={t('details')}>
        <SettingRow
          icon={Users}
          label={t('audience')}
          value={audience.trim() || t('audienceFromProfile')}
          placeholder={!audience.trim()}
          error={fieldErrors.audience}
          open={open === 'audience'}
          onToggle={() => toggle('audience')}
        >
          <Field
            label={t('audienceLabel')}
            hideLabel
            helper={
              defaults.audience
                ? t('audienceHelperProfile', { audience: defaults.audience })
                : t('audienceHelperExample')
            }
            error={fieldErrors.audience}
          >
            <Textarea
              value={audience}
              maxLength={REEL_AUDIENCE_MAX_CHARS}
              rows={2}
              onChange={(e) => setAudience(e.target.value)}
            />
          </Field>
        </SettingRow>
        <SettingRow
          icon={NotebookPen}
          label={t('anything')}
          value={notes.trim() || t('anythingPlaceholder')}
          placeholder={!notes.trim()}
          error={fieldErrors.notes}
          open={open === 'notes'}
          onToggle={() => toggle('notes')}
        >
          <Field
            label={t('anythingLabel')}
            hideLabel
            helper={t('anythingHelper')}
            error={fieldErrors.notes}
          >
            <Textarea
              value={notes}
              maxLength={REEL_NOTES_MAX_CHARS}
              rows={3}
              onChange={(e) => setNotes(e.target.value)}
            />
          </Field>
        </SettingRow>
      </SettingsGroup>
    </SettingsPanel>
  );
}
