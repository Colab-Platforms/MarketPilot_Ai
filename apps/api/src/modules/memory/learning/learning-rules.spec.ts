import { learnImageRules, learnTextRules, type ContentReview, type ImageRating } from './learning-rules';

const like: ImageRating = { rating: 'like', reasons: [] };
const dislike = (...reasons: string[]): ImageRating => ({ rating: 'dislike', reasons });
const times = <T>(n: number, value: T): T[] => Array.from({ length: n }, () => value);

describe('learnImageRules', () => {
  it('learns a reason given at least three times in the window', () => {
    const rules = learnImageRules([...times(3, dislike('too_busy')), ...times(7, like)]);
    expect(rules).toEqual([
      { key: 'image.too_busy', guidance: expect.stringContaining('simple'), supporting: 3, window: 10, confidence: 0.3 },
    ]);
  });

  it('learns nothing from two complaints or from reasons that have no line', () => {
    expect(learnImageRules([...times(2, dislike('too_busy')), ...times(5, dislike('not_my_style'))])).toEqual([]);
  });

  it('only counts the newest twenty ratings', () => {
    expect(learnImageRules([...times(20, like), ...times(5, dislike('text_wrong'))])).toEqual([]);
  });

  it('keeps the stronger of two contradicting reasons, and neither on a tie', () => {
    const stronger = learnImageRules([...times(4, dislike('too_busy')), ...times(3, dislike('too_plain'))]);
    expect(stronger.map((r) => r.key)).toEqual(['image.too_busy']);
    expect(learnImageRules([...times(3, dislike('too_busy')), ...times(3, dislike('too_plain'))])).toEqual([]);
  });

  it('counts a reason once per rating', () => {
    expect(learnImageRules(times(2, dislike('logo_wrong', 'logo_wrong')))).toEqual([]);
  });
});

const review = (decision: ContentReview['decision'], ...signals: ContentReview['signals']): ContentReview => ({
  decision,
  signals,
});

describe('learnTextRules', () => {
  it('learns a signal seen in at least three and half of the kept reviews', () => {
    const rules = learnTextRules('caption', [
      ...times(3, review('edited', 'shortened', 'removed_emoji')),
      ...times(2, review('approved')),
    ]);
    expect(rules.map((r) => [r.key, r.supporting, r.window, r.confidence])).toEqual([
      ['text.caption.shortened', 3, 5, 0.6],
      ['text.caption.removed_emoji', 3, 5, 0.6],
    ]);
    expect(rules[0]?.guidance).toBe('Keep captions short: the owner usually cuts them down.');
  });

  it('needs at least half of the window', () => {
    expect(learnTextRules('caption', [...times(3, review('edited', 'shortened')), ...times(4, review('approved'))])).toEqual(
      [],
    );
  });

  it('ignores rejected text', () => {
    expect(learnTextRules('caption', times(5, review('rejected', 'shortened')))).toEqual([]);
  });

  it('names the kind in plain words', () => {
    const rules = learnTextRules('whatsapp_message', times(3, review('edited', 'added_hashtags')));
    expect(rules[0]?.guidance).toBe('Add a few relevant hashtags to whatsapp messages.');
  });
});
