import type { DailyIdeaAnswer, DailyIdeasInput } from './daily-ideas-prompt';
import { composeDailyIdeasPrompt } from './daily-ideas-prompt';
import { normalizeDailyIdea } from './daily-ideas.task';

const input: DailyIdeasInput = {
  kind: 'post',
  brandName: 'Sharma Sweets',
  contextText: '',
  today: '2026-12-20',
  language: 'english',
  displayLanguage: 'en',
  slots: [
    { position: 1, offering: { kind: 'product', name: 'Kaju katli', category: 'Sweets', description: null, price: '₹600' } },
    { position: 2, offering: null },
  ],
  signals: [
    { id: 'occasion-christmas-2026', type: 'occasion', text: 'Christmas is in 5 days.' },
    { id: 'trend-1', type: 'trend', text: 'Gift box unboxing (format): short unboxing clips.' },
  ],
  recentTitles: [],
  usedTitles: [],
};

const answer = (extra: Partial<DailyIdeaAnswer> = {}): DailyIdeaAnswer => ({
  slot: 1,
  title: 'Christmas sweet boxes',
  hook: 'A festive box opened in one go',
  format: 'Offer post',
  reasonType: 'occasion',
  signalId: 'occasion-christmas-2026',
  reasonLabel: 'Christmas in 5 days',
  brief: 'A gift box of kaju katli on a red table with fairy lights.',
  headline: 'Sweeten your Christmas',
  postFormat: 'designed',
  shape: 'portrait',
  goal: '',
  seconds: 0,
  offeringId: '',
  ...extra,
});

describe('normalizeDailyIdea', () => {
  it('keeps an idea that cites a supplied signal of the same type', () => {
    const idea = normalizeDailyIdea(answer(), input);
    expect(idea).toMatchObject({
      position: 1,
      reason: { type: 'occasion', signalId: 'occasion-christmas-2026' },
      design: 'designed',
      shape: 'portrait',
      headline: 'Sweeten your Christmas',
    });
  });

  it('drops an idea whose signal we never supplied (an invented festival or trend)', () => {
    expect(normalizeDailyIdea(answer({ signalId: 'occasion-made-up' }), input)).toBeNull();
  });

  it('drops an idea whose signal type does not match the cited signal', () => {
    expect(normalizeDailyIdea(answer({ reasonType: 'trend' }), input)).toBeNull();
  });

  it('drops an idea for a slot we did not ask about', () => {
    expect(normalizeDailyIdea(answer({ slot: 7 }), input)).toBeNull();
  });

  it('accepts evergreen ideas without a signal', () => {
    const idea = normalizeDailyIdea(answer({ slot: 2, reasonType: 'evergreen', signalId: 'anything' }), input);
    expect(idea?.reason).toEqual({ type: 'evergreen', label: 'Christmas in 5 days', signalId: null });
  });

  it('falls back to safe values for unknown post settings', () => {
    const idea = normalizeDailyIdea(answer({ postFormat: 'poster', shape: 'banner' }), input);
    expect(idea).toMatchObject({ design: null, shape: 'square' });
  });

  it('reads reel goals and lengths, defaulting to 15 seconds', () => {
    const reel = { ...input, kind: 'reel' as const };
    expect(normalizeDailyIdea(answer({ goal: 'offer', seconds: 30, headline: '' }), reel)).toMatchObject({
      goal: 'offer',
      seconds: 30,
      headline: null,
    });
    expect(normalizeDailyIdea(answer({ goal: 'viral', seconds: 45 }), reel)).toMatchObject({ goal: 'awareness', seconds: 15 });
  });
});

describe('daily ideas prompt language', () => {
  it('asks for the headline in the brand language and the rest in English', () => {
    const { user } = composeDailyIdeasPrompt({ ...input, language: 'hinglish' });
    expect(user).toContain('headline in Hinglish');
    expect(user).toContain('every other field in English');
  });

  it('writes the idea card text in the language the owner reads the app in', () => {
    const { user } = composeDailyIdeasPrompt({ ...input, displayLanguage: 'hi' });
    expect(user).toContain('title, hook, format and reasonLabel in Hindi in Devanagari script');
  });
});

const choice = (id: string, name: string) => ({ id, kind: 'product' as const, name, category: 'Sweets', description: null, price: null });

describe('daily ideas: the model chooses the product of a post', () => {
  const chooseInput: DailyIdeasInput = {
    ...input,
    slots: [
      { position: 1, offering: null, choose: true },
      { position: 2, offering: null, choose: true },
    ],
    choices: [choice('p-kaju', 'Kaju katli'), choice('p-box', 'Gift box')],
    avoidOfferingIds: ['p-kaju'],
  };

  it('keeps the product the model chose from the brand’s list', () => {
    expect(normalizeDailyIdea(answer({ slot: 1, offeringId: 'p-box' }), chooseInput)).toMatchObject({ position: 1, offeringId: 'p-box' });
  });

  it('refuses a product that is not in the brand’s list, rather than inventing one', () => {
    expect(normalizeDailyIdea(answer({ slot: 1, offeringId: 'p-made-up' }), chooseInput)).toBeNull();
    expect(normalizeDailyIdea(answer({ slot: 1, offeringId: '' }), chooseInput)).toBeNull();
  });

  it('ignores the model’s product for a post that was given one, which stays as the owner set it', () => {
    const fixed: DailyIdeasInput = { ...input, slots: [{ position: 1, offering: null }] };
    expect(normalizeDailyIdea(answer({ slot: 1, offeringId: 'p-box' }), fixed)).toMatchObject({ offeringId: null });
  });

  it('tells the model the choices, and asks it to avoid the products already used in the plan', () => {
    const { user } = composeDailyIdeasPrompt(chooseInput);
    expect(user).toContain('p-kaju');
    expect(user).toContain('p-box');
    expect(user).toMatch(/offeringId/);
    expect(user).toMatch(/avoid/i);
  });
});

