import type { ReelCharacter, ReelSceneSpec } from '@marketpilot/contracts';
import {
  clipBrief,
  clipHash,
  keyframeBrief,
  keyframeHash,
  portraitBrief,
  portraitHash,
} from './take-briefs';
import { composeKeyframePrompt } from '../../../ai/tasks/reel/reel-image-prompt';
import { composeClipPrompt } from '../../../ai/tasks/reel/reel-clip-prompt';

const asha: ReelCharacter = {
  id: 'c1',
  name: 'Asha',
  ageRange: 'about 30',
  look: 'Long black hair',
  wardrobe: 'Teal kurta',
};
const scene: ReelSceneSpec = {
  durationSeconds: 3,
  shot: 'close_up',
  camera: 'push_in',
  setting: 'A sunlit bathroom',
  action: 'She lifts the bottle',
  characterIds: ['c1'],
  showsProduct: true,
  onScreenText: 'Try it',
  voiceover: null,
};
const product = { name: 'Hair oil', imageUrls: ['https://img.example/p1.jpg'] };
const portraits = new Map([['c1', 'https://img.example/c1.png']]);

const hashFor = (s: ReelSceneSpec, cast = [asha], urls = portraits) =>
  keyframeHash(keyframeBrief(s, cast, urls, product)!);

describe('clip hash', () => {
  it('scopes shot requirement changes to the clip and leaves a legacy clip brief unchanged', () => {
    const frame = 'https://img.example/keyframe.jpg';
    const requirements = {
      motion: 'Shake gently twice, then pause.',
      dialogueTiming: null,
      continuity: null,
    };
    const empty = { motion: null, dialogueTiming: null, continuity: null };
    const base = clipHash(clipBrief(scene, frame, 'english'));
    expect(clipHash(clipBrief({ ...scene, shotRequirements: empty }, frame, 'english'))).toBe(base);
    expect(
      clipHash(clipBrief({ ...scene, shotRequirements: requirements }, frame, 'english')),
    ).not.toBe(base);
    expect(hashFor({ ...scene, shotRequirements: requirements })).toBe(hashFor(scene));
  });
  it('keeps existing silent takes current and invalidates native audio when dialogue changes', () => {
    const keyframe = 'https://img.example/keyframe.jpg';
    const withDialogue = { ...scene, voiceover: 'Fresh barfi today.' };
    const withNativeAudio = { ...withDialogue, generateClipAudio: true };
    const hash = (spec: ReelSceneSpec) => clipHash(clipBrief(spec, keyframe, 'hinglish'));
    expect(hash(withDialogue)).toBe(hash(scene));
    expect(hash(withNativeAudio)).not.toBe(hash(withDialogue));
    expect(hash({ ...withNativeAudio, voiceover: 'Try our barfi.' })).not.toBe(
      hash(withNativeAudio),
    );
  });
});

describe('keyframe hash', () => {
  it('carries the previous ending into connected opening frames and leaves independent frames stable', () => {
    const before = 'A glass with chocolate shake over ice.';
    const after = 'A glass with pink strawberry shake.';
    const makeBrief = (spec: ReelSceneSpec, ending: string) =>
      keyframeBrief(spec, [asha], portraits, product, ending)!;
    const connected = {
      ...scene,
      openingState: 'The glass is held at chest height.',
      continuesPrevious: true,
    };
    const brief = makeBrief(connected, before);
    const prompt = composeKeyframePrompt(brief);
    expect(prompt.prompt).toContain(before);
    expect(prompt.prompt).toContain(connected.openingState);
    expect(keyframeHash(brief)).not.toBe(keyframeHash(makeBrief(connected, after)));
    expect(keyframeHash(makeBrief(scene, before))).toBe(keyframeHash(makeBrief(scene, after)));
  });

  it('sends an ending only to the video prompt and leaves the opening keyframe current', () => {
    const endingState = 'The lid is off and the chocolate shake is visible.';
    const adjusted = { ...scene, endingState };
    expect(hashFor(adjusted)).toBe(hashFor(scene));
    const frame = 'https://example.test/frame.png';
    const brief = clipBrief(adjusted, frame, 'english');
    expect(composeClipPrompt(brief)).toContain(endingState);
    expect(clipHash(brief)).not.toBe(clipHash(clipBrief(scene, frame, 'english')));
  });

  it('ignores what the picture does not show: text, voiceover, length, camera move', () => {
    const base = hashFor(scene);
    expect(
      hashFor({
        ...scene,
        onScreenText: 'Other text',
        voiceover: 'Hello',
        durationSeconds: 5,
        camera: 'pan',
      }),
    ).toBe(base);
  });

  it('changes with what the picture shows', () => {
    const base = hashFor(scene);
    expect(hashFor({ ...scene, action: 'She smiles' })).not.toBe(base);
    expect(hashFor({ ...scene, shot: 'wide' })).not.toBe(base);
    expect(hashFor({ ...scene, showsProduct: false })).not.toBe(base);
    expect(hashFor(scene, [{ ...asha, wardrobe: 'Red saree' }])).not.toBe(base);
    expect(hashFor(scene, [asha], new Map([['c1', 'https://img.example/c1-v2.png']]))).not.toBe(
      base,
    );
  });

  it('cannot be drawn until everyone in the scene has a portrait', () => {
    expect(keyframeBrief(scene, [asha], new Map(), product)).toBeNull();
  });
});

describe('service pictures', () => {
  const service = { name: 'Hair spa', imageUrls: [], service: true };

  it('follow the scene without asking for a product to be kept in shot', () => {
    const brief = keyframeBrief(scene, [asha], portraits, service);
    expect(brief?.product).toBeNull();
    expect(brief?.service).toBe(true);
  });

  it('leave product briefs, and so their hashes, as they were', () => {
    expect(keyframeBrief(scene, [asha], portraits, product)).not.toHaveProperty('service');
    expect(clipBrief(scene, 'https://img.example/k.png', 'english')).not.toHaveProperty('service');
    expect(clipBrief(scene, 'https://img.example/k.png', 'english', true)).toHaveProperty('service', true);
  });
});

describe('portrait hash', () => {
  it('ignores the name but not the look', () => {
    const base = portraitHash(portraitBrief(asha));
    expect(portraitHash(portraitBrief({ ...asha, name: 'Meera' }))).toBe(base);
    expect(portraitHash(portraitBrief({ ...asha, look: 'Short curly hair' }))).not.toBe(base);
  });
});
