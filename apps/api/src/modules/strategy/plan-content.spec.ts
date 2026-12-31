import { isPillarRunning, pillarSchema, strategyIntakeSchema, type StrategyIntake } from '@marketpilot/contracts';
import type { StrategyAnswer } from '@/modules/ai';
import { StrategyRuleError, applyEdit, buildDocument, creditsOf, planLimits, stageOf } from './plan-content';

const intake = (over: Partial<StrategyIntake> = {}): StrategyIntake =>
  strategyIntakeSchema.parse({
    primaryObjective: 'awareness',
    secondaryObjectives: [],
    audienceSummary: '',
    customerReach: null,
    preferredChannels: ['instagram'],
    toneOfVoice: null,
    topicsToAvoid: [],
    instagramUrl: '',
    facebookUrl: '',
    instagramFollowers: 120,
    facebookFollowers: null,
    postingFrequency: 'weekly_1_2',
    whatWorked: '',
    canProvide: ['product_photos'],
    reviews: '',
    postsPerWeek: 5,
    postingDays: [1, 3, 5],
    ...over,
  });

const pillar = (name: string, over: Partial<StrategyAnswer['pillars'][number]> = {}): StrategyAnswer['pillars'][number] => ({
  name,
  category: 'educational',
  themes: ['one', 'two'],
  examples: [],
  usesProduct: false,
  needs: [],
  messaging: '',
  creativeDirection: '',
  why: '',
  imagesPerWeek: 2,
  reelsPerMonth: 0,
  carouselsPerMonth: 0,
  ...over,
});

const answer: StrategyAnswer = {
  summary: '',
  positioning: '',
  gaps: [],
  voice: '',
  storytelling: '',
  callToAction: '',
  creativeDirection: '',
  boostingNote: '',
  ownerTodo: [],
  pillars: [
    pillar('Education'),
    pillar('Product', { category: 'showcase', usesProduct: true, needs: ['product_photos'], reelsPerMonth: 4 }),
    pillar('Social proof', { category: 'social_proof' }),
  ],
};

const build = (monthlyCredits: number, reelsIncluded: boolean, over: Partial<StrategyIntake> = {}) => {
  const answers = intake(over);
  const limits = planLimits({ postsPerWeek: answers.postsPerWeek, monthlyCredits, reelsIncluded, hasProducts: true });
  return { document: buildDocument(answer, { intake: answers, limits, competitors: [] }), limits, answers };
};

describe('content strategy rules', () => {
  it('sets the stage from the largest following', () => {
    expect(stageOf({ instagramFollowers: null, facebookFollowers: null })).toBe('new');
    expect(stageOf({ instagramFollowers: 100, facebookFollowers: 900 })).toBe('growing');
    expect(stageOf({ instagramFollowers: 20_000, facebookFollowers: null })).toBe('established');
  });

  it('keeps reels and pictures within the plan credits', () => {
    const { document } = build(150, true);
    expect(creditsOf(document.pillars)).toBeLessThanOrEqual(135);
    expect(document.pillars.find((p) => p.key === 'product')!.reelsPerMonth).toBeGreaterThan(0);
  });

  it('plans no reels on a plan without video', () => {
    const { document } = build(20, false);
    expect(document.pillars.every((p) => p.reelsPerMonth === 0)).toBe(true);
    expect(creditsOf(document.pillars)).toBeLessThanOrEqual(18);
  });

  it('keeps a brand pillar’s pictures free of products even when it has reels', () => {
    const limits = planLimits({ postsPerWeek: 5, monthlyCredits: 250, reelsIncluded: true, hasProducts: true });
    const lifestyle = pillar('Lifestyle', { category: 'lifestyle', reelsPerMonth: 2 });
    const document = buildDocument({ ...answer, pillars: [lifestyle, ...answer.pillars] }, { intake: intake(), limits, competitors: [] });
    expect(document.pillars[0]).toMatchObject({ usesProduct: false });
    expect(document.pillars[0]!.reelsPerMonth).toBeGreaterThan(0);
  });

  it('counts a carousel as its pictures, against the same credits', () => {
    const limits = planLimits({ postsPerWeek: 14, monthlyCredits: 40, reelsIncluded: false, hasProducts: true });
    const tips = pillar('Tips', { category: 'tips', carouselsPerMonth: 12 });
    const document = buildDocument({ ...answer, pillars: [tips, ...answer.pillars] }, { intake: intake({ postsPerWeek: 14 }), limits, competitors: [] });
    expect(creditsOf(document.pillars)).toBeLessThanOrEqual(36);
    expect(document.pillars[0]!.carouselsPerMonth).toBeLessThan(12);
  });

  it('pauses a pillar until the owner provides what it needs', () => {
    const paused = build(150, true).document.pillars.find((p) => p.key === 'social-proof')!;
    expect(paused.missing).toEqual(['customer_reviews']);
    expect(isPillarRunning(paused)).toBe(false);
    const running = build(150, true, { reviews: 'Loved it, said Asha' }).document.pillars.find((p) => p.key === 'social-proof')!;
    expect(isPillarRunning(running)).toBe(true);
  });

  it('reads a strategy written with the four older types', () => {
    const old = { ...build(150, true).document.pillars[0]!, category: undefined, examples: undefined, type: 'promotional' };
    expect(pillarSchema.parse(old)).toMatchObject({ category: 'showcase', examples: [] });
  });

  it('never plans more in a week than the owner can review', () => {
    const { document } = build(250, true, { postsPerWeek: 2 });
    const running = document.pillars.filter(isPillarRunning);
    const weekly = running.reduce((n, p) => n + p.imagesPerWeek, 0) + Math.ceil(running.reduce((n, p) => n + p.reelsPerMonth, 0) / 4);
    expect(weekly).toBeLessThanOrEqual(2);
  });

  it('refuses a reel the plan cannot make', () => {
    const { document, limits, answers } = build(20, false);
    const edit = {
      revision: 1,
      postingDays: [1],
      pillars: document.pillars.map((p) => ({ key: p.key, name: p.name, category: p.category, themes: p.themes, imagesPerWeek: 1, reelsPerMonth: 1, carouselsPerMonth: 0, active: true })),
    };
    expect(() => applyEdit(document, edit, answers, limits)).toThrow(StrategyRuleError);
  });
});
