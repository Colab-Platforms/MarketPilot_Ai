'use client';

import { useId, useState, type FormEvent } from 'react';
import { useTranslations } from 'next-intl';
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
} from '@marketpilot/ui';

const SECONDS = Array.from(
  { length: SCENE_MAX_SECONDS - SCENE_MIN_SECONDS + 1 },
  (_, i) => SCENE_MIN_SECONDS + i,
);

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

<<<<<<< Updated upstream
export function SceneForm({ scene, cast, saving, error, onSave, onCancel }: SceneFormProps) {
  const t = useTranslations('reels.sceneForm');
  const tr = useTranslations('reels');
=======
export function SceneForm({
  scene,
  previousScene,
  cast,
  saving,
  error,
  onSave,
  onCancel,
}: SceneFormProps) {
>>>>>>> Stashed changes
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
    <form onSubmit={submit} noValidate className="flex flex-col gap-4">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Field label={t('length')}>
          <Select
            value={String(durationSeconds)}
            onChange={(e) => setDuration(Number(e.target.value))}
          >
            {SECONDS.map((s) => (
              <option key={s} value={s}>
                {t('seconds', { count: s })}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('shot')}>
          <Select value={shot} onChange={(e) => setShot(e.target.value as ReelShot)}>
            {REEL_SHOTS.map((s) => (
              <option key={s.value} value={s.value}>
                {tr(`shots.${s.value}`)}
              </option>
            ))}
          </Select>
        </Field>
        <Field label={t('camera')}>
          <Select value={camera} onChange={(e) => setCamera(e.target.value as ReelCamera)}>
            {REEL_CAMERAS.map((c) => (
              <option key={c.value} value={c.value}>
                {tr(`cameras.${c.value}`)}
              </option>
            ))}
          </Select>
        </Field>
      </div>

      <Field
        label={t('where')}
        helper={t('whereHelper')}
        error={settingProblem}
      >
        <Textarea
          value={setting}
          maxLength={SCENE_SETTING_MAX_CHARS}
          rows={2}
          onChange={(e) => setSetting(e.target.value)}
        />
      </Field>

      <Field
        label={t('what')}
        helper={t('whatHelper')}
        error={actionProblem}
      >
        <Textarea
          value={action}
          maxLength={SCENE_ACTION_MAX_CHARS}
          rows={2}
          onChange={(e) => setAction(e.target.value)}
        />
      </Field>

      <FieldGroup legend="Shot requirements">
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
        <Field label="Ending state" optional helper="What should be visible when this clip ends.">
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

      {cast.length > 0 ? (
        <FieldGroup legend={t('who')}>
          <div className="flex flex-wrap gap-4">
            {cast.map((c) => (
              <label key={c.id} className="flex items-center gap-2 text-body text-ink">
                <Checkbox
                  checked={characterIds.includes(c.id)}
                  onChange={(e) => toggle(c.id, e.target.checked)}
                />
                {c.name}
              </label>
            ))}
          </div>
        </FieldGroup>
      ) : null}

      <div className="flex items-center justify-between gap-4">
        <span id={productLabelId} className="text-label text-ink">
          {t('productVisible')}
        </span>
        <Switch
          aria-labelledby={productLabelId}
          checked={showsProduct}
          onCheckedChange={setShowsProduct}
        />
      </div>

      <Field label={t('onScreenText')} optional helper={t('onScreenHelper')}>
        <Input
          value={onScreenText}
          maxLength={SCENE_TEXT_MAX_CHARS}
          onChange={(e) => setOnScreenText(e.target.value)}
        />
      </Field>

<<<<<<< Updated upstream
      <Field label={t('voiceover')} optional helper={t('voiceoverHelper')}>
=======
      <label className="flex items-center gap-2 text-body text-ink">
        <Checkbox
          checked={generateClipAudio}
          onChange={(event) => setGenerateClipAudio(event.target.checked)}
        />
        Generate sound with the clip
      </label>

      <Field
        label={generateClipAudio ? 'Actor dialogue' : 'Voiceover'}
        optional
        helper={
          generateClipAudio
            ? 'One short line for the visible actor. Leave blank for scene sounds only.'
            : 'Spoken over the clip in the finished reel.'
        }
      >
>>>>>>> Stashed changes
        <Textarea
          value={voiceover}
          maxLength={SCENE_VOICEOVER_MAX_CHARS}
          rows={2}
          onChange={(e) => setVoiceover(e.target.value)}
        />
      </Field>

      {error ? <Alert tone="danger">{error}</Alert> : null}

      <div className="flex gap-2">
        <Button type="submit" loading={saving}>
          {t('save')}
        </Button>
        <Button variant="ghost" onClick={onCancel} disabled={saving}>
          {t('cancel')}
        </Button>
      </div>
    </form>
  );
}
