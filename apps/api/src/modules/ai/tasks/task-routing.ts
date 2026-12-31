import type { ModelTier } from './task-definition';

// Which tier serves each conversational task. Models per tier are configuration (ADR 0004).
export const CONVERSE_TASKS = {
  'copilot.turn': 'reasoning',
} as const satisfies Record<string, ModelTier>;

export const STRUCTURED_TASKS = {
  'copilot.screen': 'classification',
  'copilot.suggest': 'classification',
  'copilot.summarize': 'writing',
  'competitors.profile': 'writing',
} as const satisfies Record<string, ModelTier>;

// Ideas and storyboards are the creative core of a reel and cost cents, so they get the
// strongest tier; a one-scene rewrite is small and frequent.
export const REEL_TASKS = {
  'reel.ideas': 'reasoning',
  'reel.storyboard': 'reasoning',
  'reel.scene.rewrite': 'writing',
} as const satisfies Record<string, ModelTier>;

// The creative director writes a short concept per image; good writing matters, deep reasoning does not.
export const IMAGE_TASKS = {
  'image.concept': 'writing',
  'carousel.plan': 'writing',
} as const satisfies Record<string, ModelTier>;

// Daily ideas run for every active brand each morning, so they use the writing tier: good copy
// matters, and the hard choices (which products, which signals) are made in code first.
export const IDEA_TASKS = {
  'ideas.daily': 'writing',
} as const satisfies Record<string, ModelTier>;

export const CAPTION_TASKS = {
  'caption.generate': 'writing',
} as const satisfies Record<string, ModelTier>;

// Written rarely and steers everything after it, so it gets the strongest tier.
export const STRATEGY_TASKS = {
  'strategy.generate': 'reasoning',
} as const satisfies Record<string, ModelTier>;

export type ConverseTask = keyof typeof CONVERSE_TASKS;
export type StructuredTask = keyof typeof STRUCTURED_TASKS;
