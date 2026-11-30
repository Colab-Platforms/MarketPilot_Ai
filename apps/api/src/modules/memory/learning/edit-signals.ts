export const EDIT_SIGNALS = [
  'shortened',
  'lengthened',
  'removed_emoji',
  'added_emoji',
  'removed_hashtags',
  'added_hashtags',
] as const;
export type EditSignal = (typeof EDIT_SIGNALS)[number];

// Below this a length change is a word or two, not a preference.
const MIN_LENGTH_FOR_SIGNAL = 40;
const SHORTER = 0.75;
const LONGER = 1.33;

const EMOJI = /\p{Extended_Pictographic}/gu;
const HASHTAG = /#[\p{L}\p{N}_]+/gu;
const count = (text: string, pattern: RegExp) => text.match(pattern)?.length ?? 0;

// Halving counts as removing, and at least doubling (plus one) as adding, so a single
// swapped emoji or hashtag is not read as a preference.
function countSignals(before: number, after: number, removed: EditSignal, added: EditSignal): EditSignal[] {
  if (before > 0 && after <= Math.floor(before / 2)) return [removed];
  if (after >= before * 2 + 1) return [added];
  return [];
}

// What the owner changed when editing AI text, reduced to signals that can be counted
// across many edits. Deterministic, so a learned preference can always be explained.
export function editSignals(generated: string, final: string): EditSignal[] {
  const before = generated.trim();
  const after = final.trim();
  if (!before || !after || before === after) return [];

  const signals: EditSignal[] = [];
  if (before.length >= MIN_LENGTH_FOR_SIGNAL) {
    if (after.length <= before.length * SHORTER) signals.push('shortened');
    else if (after.length >= before.length * LONGER) signals.push('lengthened');
  }
  signals.push(...countSignals(count(before, EMOJI), count(after, EMOJI), 'removed_emoji', 'added_emoji'));
  signals.push(...countSignals(count(before, HASHTAG), count(after, HASHTAG), 'removed_hashtags', 'added_hashtags'));
  return signals;
}
