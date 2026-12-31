import type { Prisma } from '@prisma/client';
import { planSettingsSchema, type PlanReview, type PostPlatform } from '@marketpilot/contracts';

// The plan as the review screen shows it. Idea text is read from the ideas each item was made from.
export interface ReviewSource {
  id: string;
  version: number;
  status: string;
  period: string | null;
  fromDay: string | null;
  toDay: string | null;
  config: Prisma.JsonValue;
  message: string | null;
  items: {
    id: string;
    position: number;
    day: string;
    time: string;
    format: string;
    ideaId: string;
    productId: string | null;
    platforms: string[];
    status: string;
    message: string | null;
  }[];
}

export function toReview(
  plan: ReviewSource,
  ideas: { id: string; title: string; hook: string; productId: string | null; prefill?: Prisma.JsonValue }[],
  // Names of the products and services the posts are about.
  productNames: ReadonlyMap<string, string>,
): PlanReview {
  const byId = new Map(ideas.map((idea) => [idea.id, idea]));
  const settings = planSettingsSchema.safeParse(plan.config);
  return {
    id: plan.id,
    status: plan.status as PlanReview['status'],
    progress: null,
    version: plan.version,
    period: (plan.period ?? 'week') as PlanReview['period'],
    from: plan.fromDay ?? '',
    to: plan.toDay ?? '',
    settings: settings.success ? settings.data : null,
    message: plan.message,
    items: plan.items.map((item) => {
      const idea = byId.get(item.ideaId);
      return {
        id: item.id,
        position: item.position,
        day: item.day,
        time: item.time,
        format: item.format as PlanReview['items'][number]['format'],
        title: idea?.title ?? '',
        hook: idea?.hook ?? '',
        productId: item.productId,
        productName: item.productId ? (productNames.get(item.productId) ?? null) : null,
        // The idea was written for another product: it must be made again before the plan is confirmed.
        needsRegenerate: (idea?.productId ?? null) !== (item.productId ?? null),
        slides: (idea?.prefill as { slides?: number | null } | null)?.slides ?? null,
        platforms: item.platforms as PostPlatform[],
        status: item.status as PlanReview['items'][number]['status'],
        message: item.message,
      };
    }),
  };
}
