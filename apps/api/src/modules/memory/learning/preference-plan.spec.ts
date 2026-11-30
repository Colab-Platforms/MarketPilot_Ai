import type { LearnedRule } from './learning-rules';
import { planPreferences, type ExistingPreference } from './preference-plan';

const rule = (key: string): LearnedRule => ({ key, guidance: 'g', supporting: 3, window: 10, confidence: 0.3 });
const pref = (id: string, key: string, status: ExistingPreference['status']): ExistingPreference => ({ id, key, status });

describe('planPreferences', () => {
  it('creates a newly supported preference', () => {
    expect(planPreferences('image.', [], [rule('image.too_busy')])).toEqual([{ op: 'create', rule: rule('image.too_busy') }]);
  });

  it('brings back a stale preference and refreshes a learned one', () => {
    const existing = [pref('a', 'image.too_busy', 'stale'), pref('b', 'image.text_wrong', 'candidate')];
    expect(planPreferences('image.', existing, [rule('image.too_busy'), rule('image.text_wrong')])).toEqual([
      { op: 'refresh', id: 'a', rule: rule('image.too_busy'), status: 'candidate' },
      { op: 'refresh', id: 'b', rule: rule('image.text_wrong'), status: 'candidate' },
    ]);
  });

  it('never brings back what the owner removed', () => {
    expect(planPreferences('image.', [pref('a', 'image.too_busy', 'rejected')], [rule('image.too_busy')])).toEqual([]);
  });

  it('keeps what the owner kept, even when evidence fades', () => {
    const kept = [pref('a', 'image.too_busy', 'verified')];
    expect(planPreferences('image.', kept, [rule('image.too_busy')])).toEqual([
      { op: 'refresh', id: 'a', rule: rule('image.too_busy'), status: 'verified' },
    ]);
    expect(planPreferences('image.', kept, [])).toEqual([]);
  });

  it('retires a learned preference that lost its support, and leaves other scopes alone', () => {
    const existing = [pref('a', 'image.too_busy', 'candidate'), pref('b', 'text.caption.shortened', 'candidate')];
    expect(planPreferences('image.', existing, [])).toEqual([{ op: 'stale', id: 'a' }]);
  });
});
