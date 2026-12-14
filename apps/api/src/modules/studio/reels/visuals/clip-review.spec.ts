import type { ReelSceneSpec } from '@marketpilot/contracts';
import { assemblyInputs } from '../assembly/assembly-inputs';
import type { ProjectRow } from '../reel.mapper';
import { clipBrief, clipHash, keyframeBrief, keyframeHash } from './take-briefs';
import { clipTargets, drawable, isUpToDate, keyframeTargets } from './visual-targets';
import { toVisuals } from './visuals.mapper';

const scene: ReelSceneSpec = {
  durationSeconds: 4,
  shot: 'close_up',
  camera: 'static',
  setting: 'On the kitchen counter',
  action: 'The bottle rocks gently twice',
  shotRequirements: {
    motion: 'Pause after the second rock.',
    dialogueTiming: null,
    continuity: null,
  },
  characterIds: [],
  showsProduct: false,
  onScreenText: null,
  voiceover: null,
};
const frameUrl = 'https://example.test/frame.png';
const take = (id: string, kind: 'keyframe' | 'clip', inputsHash: string, selected: boolean) => ({
  id,
  kind,
  subject: 'scene',
  inputsHash,
  status: 'succeeded',
  selected,
  url: kind === 'keyframe' ? frameUrl : `https://example.test/${id}.mp4`,
  createdAt: new Date('2026-12-01T00:00:00Z'),
});
const keyframe = take(
  'frame',
  'keyframe',
  keyframeHash(
    keyframeBrief(scene, [], new Map(), {
      name: 'Bottle',
      imageUrls: [],
    })!,
  ),
  true,
);
const hash = clipHash(clipBrief(scene, frameUrl, 'english'));
const sound = { music: false, voice: false };
const availability = { pictures: true, video: true };

function project(...clips: ReturnType<typeof take>[]): ProjectRow {
  return {
    id: 'reel',
    brief: {
      productId: '7782d9a7-5abc-4fe8-8418-833b28a38dcd',
      goal: 'offer',
      lengthSeconds: 15,
      language: 'english',
    },
    productName: 'Bottle',
    productImageUrls: [],
    chosenIdeaId: null,
    cast: [],
    ideas: [],
    scenes: [{ id: 'scene', position: 0, spec: scene }],
    takes: [...clips, keyframe],
  } as unknown as ProjectRow;
}

describe('clip review', () => {
  it('marks only the connected opening frame stale when the previous scene’s ending changes', () => {
    const row = project();
    const opening = { ...scene, continuesPrevious: true };
    row.scenes = [
      {
        ...row.scenes[0]!,
        id: 'previous',
        spec: { ...scene, endingState: 'A full chocolate shake.' },
      },
      { ...row.scenes[0]!, id: 'scene', spec: opening },
      { ...row.scenes[0]!, id: 'independent', spec: scene },
    ];
    const originalTargets = keyframeTargets(row).map(drawable);
    row.takes = originalTargets.map((target) => ({
      ...row.takes[0]!,
      id: target.subject,
      subject: target.subject,
      inputsHash: target.hash,
    }));
    row.scenes[0]!.spec = { ...scene, endingState: 'A full strawberry shake.' };
    expect(toVisuals(row, availability).keyframes.map((slot) => slot.outdated)).toEqual([
      false,
      true,
      false,
    ]);
    expect(clipTargets(row)[1]).toMatchObject({
      blockedBy: 'Draw the keyframes before rendering clips',
    });
  });

  it('shows the first take for review without offering another paid bulk render', () => {
    const row = project(take('first', 'clip', hash, false));
    expect(toVisuals(row, availability).clips[0]).toMatchObject({
      current: null,
      review: { id: 'first', matchesScene: true },
    });
    expect(isUpToDate(row, drawable(clipTargets(row)[0]!))).toBe(true);
    expect(assemblyInputs(row, sound)).toEqual({
      blockedBy: 'Review the rendered clips and choose a take for each scene',
    });
  });

  it('keeps the selected take in assembly while a retake is available for preview', () => {
    const row = project(take('retake', 'clip', hash, false), take('first', 'clip', hash, true));
    expect(toVisuals(row, availability).clips[0]).toMatchObject({
      current: { id: 'first' },
      review: { id: 'retake' },
    });
    expect(assemblyInputs(row, sound)).toMatchObject({
      inputs: { scenes: [{ clipUrl: 'https://example.test/first.mp4' }] },
    });
  });
});
