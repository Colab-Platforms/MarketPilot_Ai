import type { PostPlanItem } from '@prisma/client';
import type { PostPlatform, PlanSettings } from '@marketpilot/contracts';
import type { PlanIdea } from '@/modules/studio';
import type { PlannedSlot } from './plan-calendar';

const SLOT_TAKEN_NOTE = 'already had a post at that time';

export interface ItemCounts {
  planned: number;
  total: number;
  skipped: number;
  short: number;
  // Posting times that had already passed when the plan was prepared; they are left out, not moved.
  passed: number;
}

export interface PlanItemsInput {
  plan: { id: string; workspaceId: string };
  settings: PlanSettings;
  slots: PlannedSlot[];
  // The ideas each day can still give, in order. Taken from as slots are filled.
  pools: Map<string, PlanIdea[]>;
  // "day time" keys of slots that already hold a post on the calendar.
  taken: Set<string>;
  // Posting times skipped because they had passed.
  passed?: number;
  // A plan with post-level products: the idea and the product of each post, by its own slot.
  ideaFor?: (slot: PlannedSlot) => PlanIdea | undefined;
  productFor?: (slot: PlannedSlot) => string | null;
}

// Pairs each slot with an idea from its day. A slot with a post already is skipped, and a slot with
// no idea left is counted as short; neither blocks the rest of the plan.
export function planItems({ plan, settings, slots, pools, taken, passed = 0, ideaFor, productFor }: PlanItemsInput): {
  rows: Omit<PostPlanItem, 'id' | 'createdAt' | 'generationId' | 'postId' | 'message'>[];
} & ItemCounts {
  const rows: { workspaceId: string; planId: string; position: number; day: string; time: string; ideaId: string; format: string; productId: string | null; platforms: PostPlatform[]; status: 'proposed' }[] = [];
  let skipped = 0;
  let short = 0;
  for (const slot of slots) {
    if (taken.has(`${slot.day} ${slot.time}`)) {
      skipped += 1;
      continue;
    }
    const idea = ideaFor ? ideaFor(slot) : pools.get(slot.day)?.shift();
    if (!idea) {
      short += 1;
      continue;
    }
    rows.push({
      workspaceId: plan.workspaceId,
      planId: plan.id,
      position: rows.length,
      day: slot.day,
      time: slot.time,
      ideaId: idea.id,
      format: settings.format,
      productId: productFor ? productFor(slot) : (idea.prefill.productId ?? null),
      platforms: settings.platforms,
      status: 'proposed',
    });
  }
  return { rows, planned: rows.length, total: slots.length, skipped, short, passed };
}

// Says why a plan came out shorter than asked for. Null when it came out whole.
export function reviewMessage(items: ItemCounts, problems: string[]): string | null {
  if (items.planned >= items.total && problems.length === 0 && items.passed === 0) return null;
  const reasons = [
    ...(items.skipped > 0 ? [`${items.skipped} ${items.skipped === 1 ? 'slot' : 'slots'} ${SLOT_TAKEN_NOTE}`] : []),
    ...(items.short > 0 ? [`ideas ran short for ${items.short} ${items.short === 1 ? 'slot' : 'slots'}`] : []),
    ...(items.passed > 0 ? [`${items.passed} ${items.passed === 1 ? 'posting time had' : 'posting times had'} already passed and ${items.passed === 1 ? 'was' : 'were'} skipped`] : []),
    ...problems.slice(0, 1),
  ];
  return `Planned ${items.planned} of ${items.total}: ${reasons.join('; ')}`;
}
