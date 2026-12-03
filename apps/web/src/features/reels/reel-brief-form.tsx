'use client';

import { useEffect, useState } from 'react';
import { Clock, Languages, NotebookPen, Package, PenLine, Target, Users } from 'lucide-react';
import {
  REEL_AUDIENCE_MAX_CHARS,
  REEL_GOALS,
  REEL_LANGUAGES,
  REEL_LENGTHS,
  REEL_NOTES_MAX_CHARS,
  type CreateReelInput,
  type ProductItem,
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

const GOAL_ITEMS = REEL_GOALS.map((g) => ({ value: g.value, label: g.label, hint: g.hint }));
const LANGUAGE_ITEMS = REEL_LANGUAGES.map((l) => ({
  value: l.value,
  label: l.label,
  hint: 'On-screen text and voiceover',
}));
const LENGTH_HINTS: Record<string, string> = {
  '15': 'About 4 scenes. Best for getting noticed.',
  '30': 'About 7 scenes. Room for a short story.',
};
const LENGTH_ITEMS = REEL_LENGTHS.map((s) => ({
  value: String(s) as `${typeof s}`,
  label: `${s} seconds`,
  hint: LENGTH_HINTS[String(s)],
}));

type RowId = 'product' | 'goal' | 'length' | 'language' | 'audience' | 'notes';

interface ReelBriefFormProps {
  products: ProductItem[];
  defaults: ReelList['defaults'];
  submitting: boolean;
  error: string | null;
  fieldErrors: Record<string, string>;
  onSubmit: (body: CreateReelInput) => void;
  // A daily idea the owner chose; its settings replace the current ones.
  seed?: IdeaSeed<ReelPrefill> | null;
  onClearSeed?: () => void;
}

export function ReelBriefForm({
  products,
  defaults,
  submitting,
  error,
  fieldErrors,
  onSubmit,
  seed = null,
  onClearSeed,
}: ReelBriefFormProps) {
  const [open, setOpen] = useState<RowId | null>(null);
  const [productId, setProductId] = useState(products[0]?.id ?? '');
  const [goal, setGoal] = useState<ReelGoal>('awareness');
  const [length, setLength] = useState<'15' | '30'>('15');
  const [language, setLanguage] = useState<ReelLanguage>(defaults.language);
  const [audience, setAudience] = useState('');
  const [notes, setNotes] = useState('');
  const toggle = (id: RowId) => setOpen((current) => (current === id ? null : id));
  const product = products.find((p) => p.id === productId);

  // Using an idea replaces the settings with its own. A brand idea has no product, so the
  // current product stays. Only a new seed applies, so a refetch never overwrites edits.
  const productIds = products.map((p) => p.id).join(',');
  useEffect(() => {
    if (!seed) return;
    const idea = seed.prefill;
    setGoal(idea.goal);
    setLength(String(idea.lengthSeconds) as '15' | '30');
    if (idea.language) setLanguage(idea.language);
    setNotes(idea.notes);
    if (idea.productId && productIds.split(',').includes(idea.productId))
      setProductId(idea.productId);
    setOpen('notes');
  }, [seed?.id]);

  function reset() {
    setProductId(products[0]?.id ?? '');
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
      goal,
      lengthSeconds: Number(length) as 15 | 30,
      language,
      audience: audience.trim() || null,
      notes: notes.trim() || null,
    });
  }

  return (
    <SettingsPanel
      title="Reel settings"
      description="We write three ideas from these."
      onReset={reset}
      onSubmit={submit}
      note="You get three ideas to choose from, then shape the storyboard scene by scene."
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
            Write my reel
          </Button>
        </>
      }
    >
      {seed ? <IdeaSeedNote title={seed.title} onClear={onClearSeed} /> : null}
      <SettingsGroup label="Basics">
        <SettingRow
          icon={Package}
          label="Product"
          value={product?.name ?? 'Pick a product'}
          error={fieldErrors.productId}
          open={open === 'product'}
          onToggle={() => toggle('product')}
          floating
        >
          <ChoiceList
            label="Product"
            value={productId}
            onChange={(id) => {
              setProductId(id);
              setOpen(null);
            }}
            items={products.map((p) => ({
              value: p.id,
              label: p.name,
              hint: p.category ?? undefined,
            }))}
          />
        </SettingRow>
        <SettingRow
          icon={Target}
          label="Goal"
          value={REEL_GOALS.find((g) => g.value === goal)?.label ?? goal}
          open={open === 'goal'}
          onToggle={() => toggle('goal')}
        >
          <ChoiceList label="Goal" items={GOAL_ITEMS} value={goal} onChange={setGoal} />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup label="Format">
        <SettingRow
          icon={Clock}
          label="Length"
          value={`${length} seconds`}
          open={open === 'length'}
          onToggle={() => toggle('length')}
        >
          <ChoiceList label="Length" items={LENGTH_ITEMS} value={length} onChange={setLength} />
        </SettingRow>
        <SettingRow
          icon={Languages}
          label="Language"
          value={REEL_LANGUAGES.find((l) => l.value === language)?.label ?? language}
          open={open === 'language'}
          onToggle={() => toggle('language')}
        >
          <ChoiceList
            label="Language"
            items={LANGUAGE_ITEMS}
            value={language}
            onChange={setLanguage}
          />
        </SettingRow>
      </SettingsGroup>

      <SettingsGroup label="Details (optional)">
        <SettingRow
          icon={Users}
          label="Who it is for"
          value={audience.trim() || 'From your brand profile'}
          placeholder={!audience.trim()}
          error={fieldErrors.audience}
          open={open === 'audience'}
          onToggle={() => toggle('audience')}
        >
          <Field
            label="Who is it for?"
            hideLabel
            helper={
              defaults.audience
                ? `Leave empty to use your profile: ${defaults.audience}`
                : 'For example: college students in Pune who care about natural hair care.'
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
          label="Anything else"
          value={notes.trim() || 'An offer, an occasion, a feeling'}
          placeholder={!notes.trim()}
          error={fieldErrors.notes}
          open={open === 'notes'}
          onToggle={() => toggle('notes')}
        >
          <Field
            label="Anything else?"
            hideLabel
            helper="An offer, an occasion, a feeling you want, or something to avoid."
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
