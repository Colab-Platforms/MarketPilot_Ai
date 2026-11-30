import type { EditSignal } from './edit-signals';

export const IMAGE_WINDOW = 20;
export const IMAGE_MIN_SUPPORT = 3;
export const TEXT_WINDOW = 10;
export const TEXT_MIN_SUPPORT = 3;
export const TEXT_MIN_SHARE = 0.5;

// One person's current opinion of one image, newest first.
export interface ImageRating {
  rating: 'like' | 'dislike';
  reasons: string[];
}

// The latest review of one piece of AI text, newest first.
export interface ContentReview {
  decision: 'approved' | 'edited' | 'rejected';
  signals: EditSignal[];
}

// A preference the evidence supports now. Confidence is the supporting share of the window.
export interface LearnedRule {
  key: string;
  guidance: string;
  supporting: number;
  window: number;
  confidence: number;
}

// `not_my_style` has no line: no sentence says what the style is, the liked and starred
// images that become style references do.
const IMAGE_GUIDANCE: Record<string, string> = {
  too_busy: 'Keep the layout simple: one clear focal point, few props and plenty of empty space.',
  too_plain: 'Make the design richer: add texture, props and decoration that fit the brand.',
  text_wrong: 'Keep printed text short and large, and spell every word exactly as given.',
  logo_wrong: 'Take extra care with the logo: copy it exactly, keep it small and place it on a plain area.',
  product_wrong: 'Show the product exactly as in its photos: the same shape, colours, packaging and label.',
};

const nounOf = (kind: string) => `${kind.replace(/_/g, ' ')}s`;

const TEXT_GUIDANCE: Record<EditSignal, (noun: string) => string> = {
  shortened: (noun) => `Keep ${noun} short: the owner usually cuts them down.`,
  lengthened: (noun) => `Write fuller ${noun}: the owner usually adds more.`,
  removed_emoji: (noun) => `Use few or no emoji in ${noun}.`,
  added_emoji: (noun) => `Use a few fitting emoji in ${noun}: the owner usually adds them.`,
  removed_hashtags: (noun) => `Use few or no hashtags in ${noun}.`,
  added_hashtags: (noun) => `Add a few relevant hashtags to ${noun}.`,
};

const IMAGE_OPPOSITES: [string, string][] = [['too_busy', 'too_plain']];
const TEXT_OPPOSITES: [EditSignal, EditSignal][] = [
  ['shortened', 'lengthened'],
  ['removed_emoji', 'added_emoji'],
  ['removed_hashtags', 'added_hashtags'],
];

const round2 = (n: number) => Math.round(n * 100) / 100;

function tally(values: string[]): Map<string, number> {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return counts;
}

// Contradicting preferences cannot both apply: the stronger wins, and a tie means the owner
// has not settled, so neither does.
function withoutContradictions(qualifying: Set<string>, counts: Map<string, number>, pairs: [string, string][]): Set<string> {
  const kept = new Set(qualifying);
  for (const [a, b] of pairs) {
    if (!kept.has(a) || !kept.has(b)) continue;
    const ca = counts.get(a) ?? 0;
    const cb = counts.get(b) ?? 0;
    if (ca <= cb) kept.delete(a);
    if (cb <= ca) kept.delete(b);
  }
  return kept;
}

export function learnImageRules(ratings: ImageRating[]): LearnedRule[] {
  const window = ratings.slice(0, IMAGE_WINDOW);
  const counts = tally(window.filter((r) => r.rating === 'dislike').flatMap((r) => [...new Set(r.reasons)]));
  const qualifying = new Set(
    [...counts].filter(([reason, n]) => reason in IMAGE_GUIDANCE && n >= IMAGE_MIN_SUPPORT).map(([reason]) => reason),
  );
  return [...withoutContradictions(qualifying, counts, IMAGE_OPPOSITES)].map((reason) => {
    const supporting = counts.get(reason) ?? 0;
    return {
      key: `image.${reason}`,
      guidance: IMAGE_GUIDANCE[reason] as string,
      supporting,
      window: window.length,
      confidence: round2(supporting / window.length),
    };
  });
}

// Only text the owner kept counts: a rejection says the text was wrong, not how to edit it.
export function learnTextRules(kind: string, reviews: ContentReview[]): LearnedRule[] {
  const window = reviews.filter((r) => r.decision !== 'rejected').slice(0, TEXT_WINDOW);
  if (window.length === 0) return [];
  const counts = tally(window.flatMap((r) => [...new Set(r.signals)]));
  const qualifying = new Set(
    [...counts]
      .filter(([, n]) => n >= TEXT_MIN_SUPPORT && n / window.length >= TEXT_MIN_SHARE)
      .map(([signal]) => signal),
  );
  return [...withoutContradictions(qualifying, counts, TEXT_OPPOSITES)].map((signal) => {
    const supporting = counts.get(signal) ?? 0;
    return {
      key: `text.${kind}.${signal}`,
      guidance: TEXT_GUIDANCE[signal as EditSignal](nounOf(kind)),
      supporting,
      window: window.length,
      confidence: round2(supporting / window.length),
    };
  });
}
