import {
  MAX_PIECES_PER_WEEK,
  MAX_CAROUSELS_PER_MONTH,
  MAX_PILLARS,
  MAX_REELS_PER_MONTH,
  MAX_THEMES,
  MIN_PILLARS,
  REEL_CREDITS,
  SCHEDULE_WEEKS,
  estimateMonthlyCredits,
  isPillarRunning,
  type BrandStage,
  type EditStrategy,
  type Pillar,
  type PillarCategory,
  type PillarNeed,
  type StrategyDocument,
  type StrategyIntake,
} from '@marketpilot/contracts';
import type { StrategyAnswer } from '@/modules/ai';

// The rules a strategy must obey (docs/CONTENT_STRATEGY.md): the model proposes, this decides.

// Credits left aside for chat, captions and retakes.
const HEADROOM = 0.1;
const NEW_BELOW = 500;
const ESTABLISHED_ABOVE = 5_000;
const PROMOTIONAL_SHARE: Record<BrandStage, number> = { new: 0.4, growing: 0.5, established: 0.5 };

export interface PlanLimits {
  piecesPerWeek: number;
  reelsPerMonth: number;
  // Null when the plan has no fixed allowance.
  monthlyCredits: number | null;
  hasProducts: boolean;
}

export class StrategyRuleError extends Error {}

export function stageOf(intake: Pick<StrategyIntake, 'instagramFollowers' | 'facebookFollowers'>): BrandStage {
  const largest = Math.max(intake.instagramFollowers ?? 0, intake.facebookFollowers ?? 0);
  if (largest < NEW_BELOW) return 'new';
  return largest <= ESTABLISHED_ABOVE ? 'growing' : 'established';
}

export function planLimits(input: {
  postsPerWeek: number;
  monthlyCredits: number | null;
  reelsIncluded: boolean;
  hasProducts: boolean;
}): PlanLimits {
  const affordable =
    input.monthlyCredits === null ? MAX_REELS_PER_MONTH : Math.floor((input.monthlyCredits * (1 - HEADROOM)) / REEL_CREDITS);
  const reels = input.reelsIncluded && input.hasProducts ? Math.min(affordable, MAX_REELS_PER_MONTH, input.postsPerWeek * SCHEDULE_WEEKS) : 0;
  return {
    piecesPerWeek: Math.min(input.postsPerWeek, MAX_PIECES_PER_WEEK),
    reelsPerMonth: reels,
    monthlyCredits: input.monthlyCredits,
    hasProducts: input.hasProducts,
  };
}

// What a category cannot run without, whatever the model says: nothing about customers is invented.
const CATEGORY_NEEDS: Partial<Record<PillarCategory, PillarNeed>> = {
  social_proof: 'customer_reviews',
  community: 'customer_reviews',
  behind_the_scenes: 'behind_the_scenes',
};
const needsOf = (category: PillarCategory, needs: readonly PillarNeed[]): PillarNeed[] => {
  const required = CATEGORY_NEEDS[category];
  return [...new Set(required ? [...needs, required] : needs)];
};
const SELLING = new Set<PillarCategory>(['showcase', 'promotion']);
// About pictures only: a reel is always about a product, whatever its pillar.
const picturesProduct = (category: PillarCategory, proposed: boolean, limits: PlanLimits) =>
  limits.hasProducts && (proposed || category === 'showcase');

export function missingNeeds(needs: readonly PillarNeed[], intake: Pick<StrategyIntake, 'canProvide' | 'reviews'>): PillarNeed[] {
  return needs.filter((need) => (need === 'customer_reviews' ? !intake.reviews.trim() : !intake.canProvide.includes(need)));
}

const clip = (text: string, max: number) => text.replace(/\s+/g, ' ').trim().slice(0, max);
const clipAll = (items: string[], count: number, max: number) => items.map((item) => clip(item, max)).filter(Boolean).slice(0, count);
const whole = (value: number, max: number) => Math.min(max, Math.max(0, Math.round(value) || 0));

function uniqueKey(name: string, taken: Set<string>): string {
  const base = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'pillar';
  let key = base;
  for (let n = 2; taken.has(key); n += 1) key = `${base}-${n}`;
  taken.add(key);
  return key;
}

type Count = 'imagesPerWeek' | 'reelsPerMonth' | 'carouselsPerMonth';
const sumOf = (pillars: Pillar[], count: Count) => pillars.reduce((sum, p) => sum + p[count], 0);
const largest = (pillars: Pillar[], count: Count) =>
  // Later pillars give way first: the model lists the most important ones first.
  [...pillars].reverse().reduce<Pillar | null>((best, p) => (p[count] > (best?.[count] ?? 0) ? p : best), null);
const piecesPerWeek = (pillars: Pillar[]) =>
  sumOf(pillars, 'imagesPerWeek') + Math.ceil((sumOf(pillars, 'reelsPerMonth') + sumOf(pillars, 'carouselsPerMonth')) / SCHEDULE_WEEKS);

function takeOne(pillars: Pillar[], count: Count): boolean {
  const from = largest(pillars, count);
  if (!from) return false;
  from[count] -= 1;
  return true;
}

// Brings the proposed counts of the running pillars inside the limits. Mutates the pillars.
function fit(pillars: Pillar[], limits: PlanLimits, stage: BrandStage): void {
  const running = pillars.filter(isPillarRunning);
  for (const pillar of pillars) {
    if (pillar.reelsPerMonth > 0 && limits.reelsPerMonth === 0) {
      pillar.reelsPerMonth = 0;
      pillar.imagesPerWeek = Math.max(1, pillar.imagesPerWeek);
    }
  }
  while (sumOf(running, 'reelsPerMonth') > limits.reelsPerMonth && takeOne(running, 'reelsPerMonth'));

  const promotional = running.filter((p) => SELLING.has(p.category));
  const maxPromotional = Math.max(1, Math.floor(limits.piecesPerWeek * PROMOTIONAL_SHARE[stage]));
  while (sumOf(promotional, 'imagesPerWeek') > maxPromotional && takeOne(promotional, 'imagesPerWeek'));

  while (piecesPerWeek(running) > limits.piecesPerWeek) {
    if (!takeOne(running, 'imagesPerWeek') && !takeOne(running, 'carouselsPerMonth') && !takeOne(running, 'reelsPerMonth')) break;
  }
  for (const pillar of running) {
    if (pillar.imagesPerWeek + pillar.reelsPerMonth + pillar.carouselsPerMonth === 0 && piecesPerWeek(running) < limits.piecesPerWeek) pillar.imagesPerWeek = 1;
  }

  if (limits.monthlyCredits === null) return;
  const budget = limits.monthlyCredits * (1 - HEADROOM);
  const counts = () => running.map((p) => ({ ...p, running: true }));
  while (estimateMonthlyCredits(counts()) > budget) {
    if (!takeOne(running, 'reelsPerMonth') && !takeOne(running, 'carouselsPerMonth') && !takeOne(running, 'imagesPerWeek')) break;
  }
}

export function creditsOf(pillars: Pillar[]): number {
  return estimateMonthlyCredits(pillars.map((p) => ({ ...p, running: isPillarRunning(p) })));
}

export function buildDocument(
  answer: StrategyAnswer,
  context: { intake: StrategyIntake; limits: PlanLimits; competitors: StrategyDocument['competitors'] },
): StrategyDocument {
  const { intake, limits } = context;
  const taken = new Set<string>();
  const pillars: Pillar[] = answer.pillars.slice(0, MAX_PILLARS).map((proposed) => {
    const name = clip(proposed.name, 40) || 'Pillar';
    const reelsPerMonth = whole(proposed.reelsPerMonth, MAX_REELS_PER_MONTH);
    const needs = needsOf(proposed.category, proposed.needs);
    return {
      key: uniqueKey(name, taken),
      name,
      category: proposed.category,
      themes: clipAll(proposed.themes, MAX_THEMES, 80),
      examples: clipAll(proposed.examples, 3, 220),
      usesProduct: picturesProduct(proposed.category, proposed.usesProduct, limits),
      needs,
      messaging: clip(proposed.messaging, 400),
      creativeDirection: clip(proposed.creativeDirection, 400),
      why: clip(proposed.why, 300),
      imagesPerWeek: whole(proposed.imagesPerWeek, MAX_PIECES_PER_WEEK),
      reelsPerMonth,
      carouselsPerMonth: whole(proposed.carouselsPerMonth, MAX_CAROUSELS_PER_MONTH),
      active: true,
      missing: missingNeeds(needs, intake),
    };
  });
  if (pillars.length < MIN_PILLARS) throw new StrategyRuleError('Too few content pillars');
  const stage = stageOf(intake);
  fit(pillars, limits, stage);

  const followers = (['instagram', 'facebook'] as const).flatMap((platform) => {
    const count = intake[`${platform}Followers`];
    return count === null ? [] : [{ platform, count, source: 'typed' as const }];
  });
  return {
    stage,
    followers,
    summary: clip(answer.summary, 900),
    positioning: clip(answer.positioning, 600),
    competitors: context.competitors,
    gaps: clipAll(answer.gaps, 5, 200),
    messaging: {
      voice: clip(answer.voice, 300),
      storytelling: clip(answer.storytelling, 300),
      callToAction: clip(answer.callToAction, 160),
    },
    creativeDirection: clip(answer.creativeDirection, 600),
    boostingNote: clip(answer.boostingNote, 300),
    ownerTodo: clipAll(answer.ownerTodo, 5, 200),
    pillars,
    postingDays: [...new Set(intake.postingDays)].sort((a, b) => a - b),
  };
}

// The owner's changes to a draft. Their counts are kept as given (going over credits only warns);
// what the platform cannot make at all is refused.
export function applyEdit(document: StrategyDocument, edit: EditStrategy, intake: StrategyIntake, limits: PlanLimits): StrategyDocument {
  const existing = new Map(document.pillars.map((p) => [p.key, p]));
  const taken = new Set(edit.pillars.flatMap((p) => (p.key && existing.has(p.key) ? [p.key] : [])));
  const pillars: Pillar[] = edit.pillars.map(({ key, ...change }) => {
    const before = key ? existing.get(key) : undefined;
    if (change.reelsPerMonth > 0 && limits.reelsPerMonth === 0) {
      throw new StrategyRuleError(limits.hasProducts ? 'Reels are not included in your plan' : 'Add a product before planning reels');
    }
    // A pillar moved to another category drops the old category's needs and ideas.
    const kept = before?.category === change.category ? before : undefined;
    const needs = needsOf(change.category, kept?.needs ?? []);
    return {
      key: before?.key ?? uniqueKey(change.name, taken),
      usesProduct: kept?.usesProduct ?? picturesProduct(change.category, false, limits),
      needs,
      examples: kept?.examples ?? [],
      messaging: before?.messaging ?? '',
      creativeDirection: before?.creativeDirection ?? '',
      why: before?.why ?? '',
      ...change,
      missing: missingNeeds(needs, intake),
    };
  });
  return { ...document, pillars, postingDays: [...new Set(edit.postingDays)].sort((a, b) => a - b) };
}
