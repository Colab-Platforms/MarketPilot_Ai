import { Logger } from '@nestjs/common';
import { createImageGenerationSchema, createPostSchema, ErrorCode, type PostPlatform } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { CalendarReadService, CaptionService, PostsService } from '@/modules/calendar';
import { IdeasService, ImageGenerationService, PLANNED_KEY_PREFIX, type PlanIdea } from '@/modules/studio';
import type { PostPlanItem } from '@prisma/client';
import { addDays } from '../plan-slots';
import type { PlanFormatHandler, PlanItemPatch, PlanStepContext } from '../plan-format.registry';

const GENERIC = 'We could not make this draft';

// Picture posts (docs/AUTO_PLANNER.md): the idea's picture is made first, then the caption is
// written from that picture, then the draft is saved for approval.
export class ImagePlanHandler implements PlanFormatHandler {
  readonly format = 'image' as const;
  private readonly logger = new Logger(ImagePlanHandler.name);

  constructor(
    private readonly ideas: IdeasService,
    private readonly images: ImageGenerationService,
    private readonly captions: CaptionService,
    private readonly posts: PostsService,
    private readonly calendar: CalendarReadService,
  ) {}

  async start({ actor, item }: PlanStepContext): Promise<PlanItemPatch> {
    const idea = await this.ideaOf(actor.workspaceId, item);
    const { brief, format, productId, headline, design } = idea.prefill;
    const input = createImageGenerationSchema.parse({
      brief: brief.length >= 10 ? brief : `${idea.title}. ${idea.hook}`,
      format,
      productId,
      headline,
      design,
      variants: 1,
    });
    const generation = await this.images.create(actor, input, `${PLANNED_KEY_PREFIX}${item.id}`);
    await this.ideas.markDrafted(actor.workspaceId, idea.id, generation.id);
    return { status: 'making', generationId: generation.id };
  }

  async complete({ actor, plan, item, platforms }: PlanStepContext): Promise<PlanItemPatch | null> {
    const generation = await this.images.get(actor, item.generationId!);
    if (generation.status === 'queued' || generation.status === 'running') return null;
    const assetId = generation.images[0]?.assetId;
    if (!assetId) return { status: 'failed', message: generation.message ?? GENERIC };

    const idea = await this.ideaOf(actor.workspaceId, item);
    const { caption, hashtags } = await this.captionFor(actor, idea, assetId, platforms);
    const post = await this.posts.create(
      actor,
      createPostSchema.parse({
        assetIds: [assetId],
        platforms,
        title: idea.title.slice(0, 120),
        caption,
        hashtags,
        schedule: { day: await this.stillAhead(plan.workspaceId, item.day), time: item.time },
      }),
      `plan:${item.id}`,
      { source: 'planner', sourceId: plan.id },
    );
    return { status: 'done', postId: post.id };
  }

  // A draft without a written caption is still worth showing: the owner approves or edits it.
  private async captionFor(actor: PlanStepContext['actor'], idea: PlanIdea, assetId: string, platforms: PostPlatform[]) {
    try {
      const note = `${idea.title}. ${idea.hook} ${idea.reason}`.slice(0, 500);
      const { options } = await this.captions.suggest(actor, { assetIds: [assetId], platforms, note });
      if (options[0]) return options[0];
    } catch (error) {
      this.logger.warn(`Caption for a planned post failed (${error instanceof Error ? error.message : 'unknown'})`);
    }
    return { caption: idea.hook, hashtags: [] };
  }

  private async ideaOf(workspaceId: string, item: PostPlanItem): Promise<PlanIdea> {
    const idea = await this.ideas.postIdea(workspaceId, item.ideaId);
    if (!idea) throw new DomainError(ErrorCode.NotFound, 'This idea no longer exists', 404);
    return idea;
  }

  // A plan delayed past a slot's day moves that post to tomorrow instead of failing.
  private async stillAhead(workspaceId: string, day: string): Promise<string> {
    const { today } = await this.calendar.range(workspaceId, { from: day, to: day });
    return day > today ? day : addDays(today, 1);
  }
}
