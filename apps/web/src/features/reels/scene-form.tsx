'use client';

import { useId, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
import { Package, UserRound } from 'lucide-react';
import {
  REEL_CAMERAS,
  REEL_SHOTS,
  SCENE_ACTION_MAX_CHARS,
  SCENE_MAX_SECONDS,
  SCENE_MIN_SECONDS,
  SCENE_SETTING_MAX_CHARS,
  SCENE_TEXT_MAX_CHARS,
  SCENE_VOICEOVER_MAX_CHARS,
  SHOT_REQUIREMENT_MAX_CHARS,
  type ReelCamera,
  type ReelCharacter,
  type ReelScene,
  type ReelShot,
  type ShotRequirements,
  type UpdateReelScene,
} from '@marketpilot/contracts';
import {
  Alert,
  Button,
  Checkbox,
  Field,
  FieldGroup,
  Input,
  Select,
  Switch,
  Textarea,
  cn,
} from '@marketpilot/ui';

const SECONDS = Array.from(
  { length: SCENE_MAX_SECONDS - SCENE_MIN_SECONDS + 1 },
  (_, i) => SCENE_MIN_SECONDS + i,
);
const sceneTextareaClass =
  'min-h-[70px] rounded-lg border-line-strong px-3 py-3 text-[15px] leading-[22px] [field-sizing:content] supports-[field-sizing:content]:resize-none';

const SHOT_FIELDS = [
  { key: 'motion', label: 'Motion and pace', placeholder: 'Lift slowly, then hold steady.' },
  {
    key: 'dialogueTiming',
    label: 'When to speak',
    placeholder: 'Speak after lowering the bottle.',
  },
  {
    key: 'continuity',
    label: 'What stays consistent',
    placeholder: 'Keep the label facing the camera.',
  },
] as const;

interface SceneFormProps {
  scene: ReelScene;
  previousScene?: ReelScene;
  cast: ReelCharacter[];
  saving: boolean;
  error: string | null;
  onSave: (changes: UpdateReelScene) => void;
  onCancel: () => void;
}

export function SceneForm({
  scene,
  previousScene,
  cast,
  saving,
  error,
  onSave,
  onCancel,
}: SceneFormProps) {
  const t = useTranslations('reels.sceneForm');
  const tr = useTranslations('reels');
  const productLabelId = useId();
  const [durationSeconds, setDuration] = useState(scene.durationSeconds);
  const [shot, setShot] = useState<ReelShot>(scene.shot);
  const [camera, setCamera] = useState<ReelCamera>(scene.camera);
  const [setting, setSetting] = useState(scene.setting);
  const [action, setAction] = useState(scene.action);
  const [openingState, setOpeningState] = useState(scene.openingState ?? '');
  const [endingState, setEndingState] = useState(scene.endingState ?? '');
  const [continuesPrevious, setContinuesPrevious] = useState(scene.continuesPrevious ?? false);
  const [shotRequirements, setShotRequirements] = useState<ShotRequirements>(
    scene.shotRequirements ?? { motion: null, dialogueTiming: null, continuity: null },
  );
  const [characterIds, setCharacterIds] = useState(scene.characterIds);
  const [showsProduct, setShowsProduct] = useState(scene.showsProduct);
  const [onScreenText, setOnScreenText] = useState(scene.onScreenText ?? '');
  const [voiceover, setVoiceover] = useState(scene.voiceover ?? '');
  const [generateClipAudio, setGenerateClipAudio] = useState(scene.generateClipAudio ?? false);

  const settingProblem = setting.trim() ? undefined : t('whereMissing');
  const actionProblem = action.trim() ? undefined : t('whatMissing');
  const spokenWords = voiceover.match(/\S+/gu)?.length ?? 0;
  const spokenWordBudget = Math.floor((durationSeconds - 0.5) * 2.5);

  function toggle(id: string, on: boolean) {
    setCharacterIds((current) => (on ? [...current, id] : current.filter((c) => c !== id)));
  }

  function submit(event: FormEvent) {
    event.preventDefault();
    if (settingProblem || actionProblem) return;
    const requirements = {
      motion: shotRequirements.motion?.trim() || null,
      dialogueTiming: shotRequirements.dialogueTiming?.trim() || null,
      continuity: shotRequirements.continuity?.trim() || null,
    };
    onSave({
      durationSeconds,
      shot,
      camera,
      setting: setting.trim(),
      action: action.trim(),
      ...(openingState.trim() || scene.openingState
        ? { openingState: openingState.trim() || null }
        : {}),
      ...(endingState.trim() || scene.endingState
        ? { endingState: endingState.trim() || null }
        : {}),
      ...(continuesPrevious !== (scene.continuesPrevious ?? false) && { continuesPrevious }),
      ...(Object.values(requirements).some(Boolean)
        ? { shotRequirements: requirements }
        : scene.shotRequirements
          ? { shotRequirements: null }
          : {}),
      characterIds,
      showsProduct,
      onScreenText: onScreenText.trim() || null,
      voiceover: voiceover.trim() || null,
      generateClipAudio,
    });
  }

  return (
    <form onSubmit={submit} noValidate className="min-w-0">
      <fieldset disabled={saving} className="flex min-w-0 flex-col gap-4">
        <fieldset className="min-w-0" disabled={saving}>
          <legend className="mb-2 text-label text-ink">{t('length')}</legend>
          <div className="grid grid-cols-4 gap-1 rounded-md bg-subtle p-1">
            {SECONDS.filter((seconds) => seconds <= 5).map((seconds) => (
              <label key={seconds} className="cursor-pointer">
                <input
                  className="peer sr-only"
                  type="radio"
                  name={`duration-${scene.id}`}
                  value={seconds}
                  checked={durationSeconds === seconds}
                  onChange={() => setDuration(seconds)}
                />
                <span className="flex min-h-[44px] items-center justify-center rounded-lg border border-transparent px-1 text-label text-ink-secondary peer-checked:border-line peer-checked:bg-surface peer-checked:font-semibold peer-checked:text-ink peer-checked:shadow-1 peer-focus-visible:ring-2 peer-focus-visible:ring-accent">
                  {t('secondsShort', { count: seconds })}
                </span>
              </label>
            ))}
          </div>
          <details className="mt-2" open={durationSeconds > 5 || undefined}>
            <summary className="cursor-pointer text-caption text-ink-secondary">
              {t('longerLengths')}
            </summary>
            <Select
              className="mt-2"
              aria-label={t('longerLengths')}
              value={durationSeconds > 5 ? String(durationSeconds) : ''}
              onChange={(event) => setDuration(Number(event.target.value))}
            >
              <option value="" disabled>
                {t('longerLengths')}
              </option>
              {SECONDS.filter((seconds) => seconds > 5).map((seconds) => (
                <option key={seconds} value={seconds}>
                  {t('secondsShort', { count: seconds })}
                </option>
              ))}
            </Select>
          </details>
        </fieldset>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <Field label={t('shot')}>
            <Select
              className="h-control-xl rounded-lg border-line-strong"
              value={shot}
              onChange={(e) => setShot(e.target.value as ReelShot)}
            >
              {REEL_SHOTS.map((s) => (
                <option key={s.value} value={s.value}>
                  {tr(`shots.${s.value}`)}
                </option>
              ))}
            </Select>
          </Field>
          <Field label={t('camera')}>
            <Select
              className="h-control-xl rounded-lg border-line-strong"
              value={camera}
              onChange={(e) => setCamera(e.target.value as ReelCamera)}
            >
              {REEL_CAMERAS.map((c) => (
                <option key={c.value} value={c.value}>
                  {tr(`cameras.${c.value}`)}
                </option>
              ))}
            </Select>
          </Field>
        </div>

        <Field label={t('what')} helper={t('whatHelper')} error={actionProblem}>
          <Textarea
            className={cn(sceneTextareaClass, 'min-h-[92px]')}
            value={action}
            maxLength={SCENE_ACTION_MAX_CHARS}
            rows={3}
            onChange={(e) => setAction(e.target.value)}
          />
        </Field>

        <Field label={t('where')} helper={t('whereHelper')} error={settingProblem}>
          <Textarea
            className={sceneTextareaClass}
            value={setting}
            maxLength={SCENE_SETTING_MAX_CHARS}
            rows={2}
            onChange={(e) => setSetting(e.target.value)}
          />
        </Field>

        <details className="rounded-md border border-line px-3 py-2">
          <summary className="cursor-pointer text-label text-ink">{t('shotRequirements')}</summary>
          <div className="mt-3">
            <FieldGroup legend={t('shotRequirements')} hideLegend>
              {previousScene ? (
                <label className="flex items-center gap-2 text-body text-ink">
                  <Checkbox
                    checked={continuesPrevious}
                    onChange={(event) => setContinuesPrevious(event.target.checked)}
                  />
                  Carry over the previous scene’s ending
                </label>
              ) : null}
              {previousScene && continuesPrevious ? (
                <p className="text-caption text-ink-secondary">
                  {previousScene.endingState ??
                    'Add an ending state to the previous scene to carry it over.'}
                </p>
              ) : null}
              <Field
                label="Opening state"
                optional
                helper="What must already be visible in the keyframe."
              >
                <Input
                  value={openingState}
                  maxLength={SHOT_REQUIREMENT_MAX_CHARS}
                  onChange={(event) => setOpeningState(event.target.value)}
                />
              </Field>
              <Field
                label="Ending state"
                optional
                helper="What should be visible when this clip ends."
              >
                <Input
                  value={endingState}
                  maxLength={SHOT_REQUIREMENT_MAX_CHARS}
                  onChange={(event) => setEndingState(event.target.value)}
                />
              </Field>
              {SHOT_FIELDS.map(({ key, label, placeholder }) => (
                <Field key={key} label={label} optional>
                  <Input
                    value={shotRequirements[key] ?? ''}
                    maxLength={SHOT_REQUIREMENT_MAX_CHARS}
                    placeholder={placeholder}
                    onChange={(event) => {
                      const value = event.target.value;
                      setShotRequirements((current) => ({ ...current, [key]: value }));
                    }}
                  />
                </Field>
              ))}
            </FieldGroup>
          </div>
        </details>

        {cast.length > 0 ? (
          <FieldGroup legend={t('peopleInScene')}>
            <div className="flex flex-wrap gap-2">
              {cast.map((c) => {
                const selected = characterIds.includes(c.id);
                return (
                  <button
                    key={c.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => toggle(c.id, !selected)}
                    className={cn(
                      'inline-flex min-h-[44px] items-center gap-2 rounded-full border px-3 text-body font-medium focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent disabled:opacity-60',
                      selected
                        ? 'border-accent bg-accent-subtle text-accent'
                        : 'border-line-strong bg-surface text-ink hover:bg-subtle',
                    )}
                  >
                    <UserRound className="size-4" aria-hidden="true" /> {c.name}
                  </button>
                );
              })}
            </div>
          </FieldGroup>
        ) : null}

        <div className="flex items-center justify-between gap-4 rounded-md border border-line px-3 py-2">
          <div className="flex items-center gap-3">
            <span className="flex size-8 items-center justify-center rounded-md bg-subtle">
              <Package className="size-4" aria-hidden="true" />
            </span>
            <div>
              <p id={productLabelId} className="text-body font-semibold">
                {t('showProduct')}
              </p>
              <p className="text-caption text-ink-secondary">
                {t(showsProduct ? 'productShown' : 'productHidden')}
              </p>
            </div>
          </div>
          <Switch
            aria-labelledby={productLabelId}
            checked={showsProduct}
            onCheckedChange={setShowsProduct}
          />
        </div>

        <Field
          label={t('onScreenText')}
          optional
          helper={t('textCount', { count: onScreenText.length, max: SCENE_TEXT_MAX_CHARS })}
        >
          <Input
            className="h-12 rounded-lg border-line-strong text-[15px]"
            value={onScreenText}
            maxLength={SCENE_TEXT_MAX_CHARS}
            onChange={(e) => setOnScreenText(e.target.value)}
          />
        </Field>
        {(onScreenText.match(/\S+/gu)?.length ?? 0) > 6 ? (
          <p className="text-caption text-ink-secondary">{t('overlayBudget')}</p>
        ) : null}

        <label className="flex items-center gap-2 text-body text-ink">
          <Checkbox
            checked={generateClipAudio}
            onChange={(event) => setGenerateClipAudio(event.target.checked)}
          />
          {t('generateClipAudio')}
        </label>

        <Field
          label={generateClipAudio ? t('actorDialogue') : t('voiceover')}
          optional
          helper={
            spokenWords > 0
              ? t('speechEstimate', {
                  seconds: Math.ceil(spokenWords / 2.5 + 0.5),
                  length: durationSeconds,
                })
              : generateClipAudio
                ? t('actorDialogueHelper')
                : t('voiceoverHelper')
          }
        >
          <Textarea
            className={sceneTextareaClass}
            value={voiceover}
            maxLength={SCENE_VOICEOVER_MAX_CHARS}
            rows={2}
            onChange={(e) => setVoiceover(e.target.value)}
          />
        </Field>
        {spokenWords > spokenWordBudget ? (
          <p className="text-caption text-ink-secondary">
            {t('speechBudget', { count: spokenWordBudget })}
          </p>
        ) : null}

        {error ? <Alert tone="danger">{error}</Alert> : null}

        <div className="flex gap-2">
          <Button type="submit" loading={saving}>
            {t('save')}
          </Button>
          <Button type="button" variant="ghost" onClick={onCancel} disabled={saving}>
            {t('reset')}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
