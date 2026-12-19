import {
  ideaReasonTypeSchema,
  imageDesignSchema,
  imageFormatSchema,
  reelGoalSchema,
  type IdeaReasonType,
  type ImageDesign,
  type ImageFormat,
  type ReelGoal,
} from '@marketpilot/contracts';
import { LlmError, type LlmPort, type LlmUsage } from '@/infra/llm-providers';
import {
  DAILY_IDEAS_JSON_SCHEMA,
  composeDailyIdeasPrompt,
  dailyIdeasAnswerSchema,
  type DailyIdeaAnswer,
  type DailyIdeasInput,
} from './daily-ideas-prompt';

export const DAILY_IDEAS_PROMPT_VERSION = 'ideas.daily@2';

export interface DailyIdeaDraft {
  position: number;
  title: string;
  hook: string;
  format: string;
  reason: { type: IdeaReasonType; label: string; signalId: string | null };
  brief: string;
  // The product the model chose, for a slot marked `choose`; null otherwise.
  offeringId: string | null;
  // Posts only.
  headline: string | null;
  design: ImageDesign | null;
  shape: ImageFormat;
  // Reels only.
  goal: ReelGoal;
  seconds: 15 | 30;
}

export interface DailyIdeasResult {
  ideas: DailyIdeaDraft[];
  usage: LlmUsage;
  promptVersion: string;
}

const clip = (text: string, max: number) => {
  const trimmed = text.replace(/\s+/g, ' ').trim();
  return trimmed.length <= max ? trimmed : `${trimmed.slice(0, max - 1).trimEnd()}…`;
};

// Keeps an idea only when it is for a slot we asked about and its reason cites a signal we
// supplied, with the matching type. Anything else is how a model invents trends or festivals.
export function normalizeDailyIdea(answer: DailyIdeaAnswer, input: DailyIdeasInput): DailyIdeaDraft | null {
  const slot = input.slots.find((s) => s.position === answer.slot);
  if (!slot) return null;
  // A product the model chooses must be one of ours; anything else is an invented product.
  let offeringId: string | null = null;
  if (slot.choose) {
    if (!input.choices?.some((c) => c.id === answer.offeringId)) return null;
    offeringId = answer.offeringId;
  }
  const title = clip(answer.title, 70);
  const brief = clip(answer.brief, 400);
  if (!title || !brief) return null;

  const type = ideaReasonTypeSchema.safeParse(answer.reasonType);
  if (!type.success) return null;
  let signalId: string | null = null;
  if (type.data !== 'evergreen') {
    const signal = input.signals.find((s) => s.id === answer.signalId);
    if (!signal || signal.type !== type.data) return null;
    signalId = signal.id;
  }

  const design = imageDesignSchema.safeParse(answer.postFormat);
  const shape = imageFormatSchema.safeParse(answer.shape);
  const goal = reelGoalSchema.safeParse(answer.goal);
  const headline = clip(answer.headline, 60);
  return {
    position: answer.slot,
    title,
    hook: clip(answer.hook, 140),
    format: clip(answer.format, 40) || (input.kind === 'post' ? 'Post' : 'Reel'),
    reason: { type: type.data, label: clip(answer.reasonLabel, 40) || 'For today', signalId },
    brief,
    headline: input.kind === 'post' && headline ? headline : null,
    design: design.success ? design.data : null,
    shape: shape.success ? shape.data : 'square',
    goal: goal.success ? goal.data : 'awareness',
    seconds: answer.seconds === 30 ? 30 : 15,
    offeringId,
  };
}

export async function writeDailyIdeas(llm: LlmPort, model: string, input: DailyIdeasInput): Promise<DailyIdeasResult> {
  const { system, user } = composeDailyIdeasPrompt(input);
  const response = await llm.generateStructured({
    task: `ideas.${input.kind}.daily`,
    model,
    system,
    user,
    schemaName: 'daily_ideas',
    jsonSchema: DAILY_IDEAS_JSON_SCHEMA,
    maxOutputTokens: 6_000,
    timeoutMs: 120_000,
  });
  const parsed = dailyIdeasAnswerSchema.safeParse(response.data);
  if (!parsed.success) throw new LlmError('invalid_output', 'The daily ideas did not match their schema');

  const bySlot = new Map<number, DailyIdeaDraft>();
  for (const answer of parsed.data.ideas) {
    const idea = normalizeDailyIdea(answer, input);
    if (idea && !bySlot.has(idea.position)) bySlot.set(idea.position, idea);
  }
  return {
    ideas: [...bySlot.values()].sort((a, b) => a.position - b.position),
    usage: response.usage,
    promptVersion: DAILY_IDEAS_PROMPT_VERSION,
  };
}
