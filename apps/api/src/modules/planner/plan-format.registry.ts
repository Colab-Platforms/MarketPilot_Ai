import type { PostPlan, PostPlanItem, PlanItemStatus } from '@prisma/client';
import { ErrorCode, PLAN_FORMATS, type PlanFormat, type PostPlatform } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import type { PostActor } from '@/modules/calendar';

// What a handler may change on an item. The runner stores it; handlers never write plan state.
export type PlanItemPatch = Partial<Pick<PostPlanItem, 'status' | 'generationId' | 'postId' | 'message'>> & {
  status: PlanItemStatus;
};

export interface PlanStepContext {
  actor: PostActor;
  plan: PostPlan;
  item: PostPlanItem;
  // The places this item is posted to, already resolved for the plan.
  platforms: PostPlatform[];
  // The brand's zone: the posting time is a wall clock in it.
  timeZone: string;
}

// One content format's work inside a plan. The scheduler and the plan workflow do not know which
// format they are running; they call the handler registered for the item's format.
export interface PlanFormatHandler {
  readonly format: PlanFormat;
  // The first, paid step: start the picture or clip for a waiting item. Returns null to leave it.
  start(context: PlanStepContext): Promise<PlanItemPatch | null>;
  // The second step: once the generation is ready, write the draft. Returns null while it is not ready.
  complete(context: PlanStepContext): Promise<PlanItemPatch | null>;
}

// Handlers are registered at start-up. A format is offered to the owner only when the contract
// switches it on (PLAN_FORMATS), so enabling a format needs both the handler and that flag.
export class PlanFormatRegistry {
  private readonly handlers: ReadonlyMap<PlanFormat, PlanFormatHandler>;

  constructor(handlers: readonly PlanFormatHandler[]) {
    this.handlers = new Map(handlers.map((handler) => [handler.format, handler]));
  }

  isAvailable(format: PlanFormat): boolean {
    const enabled = PLAN_FORMATS.some((entry) => entry.format === format && entry.enabled);
    return enabled && this.handlers.has(format);
  }

  assertAvailable(format: string): asserts format is PlanFormat {
    if (!this.isAvailable(format as PlanFormat)) throw unsupportedFormat();
  }

  handlerFor(format: string): PlanFormatHandler {
    const handler = this.handlers.get(format as PlanFormat);
    if (!handler) throw unsupportedFormat();
    return handler;
  }
}

function unsupportedFormat(): DomainError {
  return new DomainError(ErrorCode.Validation, 'This content format is not available yet', 400, {
    fields: { format: 'Only image posts for now' },
  });
}
