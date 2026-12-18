import type { ReelCamera, ReelLanguage, ShotRequirements } from '@marketpilot/contracts';

export const REEL_CLIP_PROMPT_VERSION = 'reel.clip@2';
const GUIDED_CLIP_PROMPT_VERSION = 'reel.clip@3';
// Kling renders 3 to 15 seconds; a shorter scene is rendered at 3 and trimmed at assembly.
export const MIN_CLIP_SECONDS = 3;

const CLIP_LANGUAGES: Record<ReelLanguage, string> = {
  english: 'English',
  hindi: 'Hindi',
  hinglish: 'Hinglish (Hindi mixed naturally with English)',
};

// On-screen text and separately mixed voiceover are added at assembly.
export interface ReelClipBrief {
  keyframeUrl: string;
  camera: ReelCamera;
  action: string;
  durationSeconds: number;
  endingState?: string;
  shotRequirements?: ShotRequirements;
  audio?: { dialogue: string | null; language: ReelLanguage };
  // Set only for a service, so product reels keep the hash of clips already made.
  service?: true;
}

const CAMERA: Record<ReelCamera, string> = {
  static: 'Locked-off camera; all the movement comes from the subject.',
  push_in: 'The camera pushes in steadily toward the subject.',
  pull_out: 'The camera pulls back steadily to reveal more of the scene.',
  pan: 'The camera pans smoothly to follow the action.',
  tracking: 'The camera tracks alongside the subject as they move.',
  handheld: 'Natural handheld movement, like a creator filming on a phone.',
};

export const clipSeconds = (brief: ReelClipBrief) =>
  Math.max(brief.audio ? 4 : MIN_CLIP_SECONDS, Math.ceil(brief.durationSeconds));

export function clipPromptVersion(brief: ReelClipBrief): string {
  if (brief.endingState) return 'reel.clip@4';
  return brief.shotRequirements ? GUIDED_CLIP_PROMPT_VERSION : REEL_CLIP_PROMPT_VERSION;
}

// The starting frame anchors appearance. The prompt directs the motion and any speech.
export function composeClipPrompt(brief: ReelClipBrief): string {
  const requirements = brief.shotRequirements;
  return [
    `${brief.action.replace(/\s+/g, ' ').trim()}`,
    CAMERA[brief.camera],
    requirements || brief.endingState
      ? 'Use natural, physically plausible motion. Follow the action in order and allow the subject to pause or settle.'
      : 'Lively, natural motion that continues for the whole clip: people move, breathe and react, never a still image.',
    ...(requirements?.motion ? [`Motion: ${requirements.motion}`] : []),
    ...(brief.service
      ? ['Keep every person, face, outfit and the place exactly as in the first frame.', 'No new people, no text, no captions.']
      : [
          'Keep every person, face, outfit and the product exactly as in the first frame.',
          'The product stays one single item with its label readable. No new people, no text, no captions.',
    ...(requirements?.continuity ? [`Keep consistent: ${requirements.continuity}`] : []),
    ...(brief.endingState
      ? [
          `End the visible action in this state within ${brief.durationSeconds} seconds: ${brief.endingState}`,
        ]
      : []),
    ...(brief.audio
      ? audioDirections(brief.audio, brief.durationSeconds, requirements?.dialogueTiming)
      : []),
        ]),
  ].join(' ');
}

function audioDirections(
  audio: NonNullable<ReelClipBrief['audio']>,
  seconds: number,
  dialogueTiming?: string | null,
): string[] {
  const deadline = `finish within the first ${seconds} seconds.`;
  const timing = dialogueTiming
    ? `Dialogue timing: ${dialogueTiming} Also, ${deadline}`
    : `Start promptly and ${deadline}`;
  const direction = audio.dialogue
    ? `One visible actor speaks exactly ${JSON.stringify(audio.dialogue)} in ${CLIP_LANGUAGES[audio.language]}, with synchronized lips. ${timing} No extra dialogue.`
    : 'Use scene ambience and sound effects that match the action. No speech or narration.';
  return [direction, 'Use only natural sounds from the scene. No background music.'];
}
