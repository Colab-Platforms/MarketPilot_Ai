import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/infra/prisma';
import { MediaStoragePort } from '@/infra/storage';
import { AiService, type CarouselPlanInput, type ImageBrief, type LlmUsage } from '@/modules/ai';
import { AssetsService } from '@/modules/assets';
import { CreditService, costOf } from '@/modules/billing';
import { failureCode, generatedFolder, messageFor, totalCost } from './image-job.runner';

export interface CarouselJob {
  generationId: string;
  workspaceId: string;
  brief: ImageBrief;
  plan: CarouselPlanInput;
}

// One carousel: the slides are written, the cover is drawn, then the rest are drawn to match it.
// A failure before the cover exists is thrown, and the caller closes the job.
@Injectable()
export class CarouselJobRunner {
  private readonly logger = new Logger(CarouselJobRunner.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly storage: MediaStoragePort,
    private readonly assets: AssetsService,
    private readonly credits: CreditService,
  ) {}

  async run(job: CarouselJob): Promise<void> {
    await this.prisma.withTenant(job.workspaceId, (tx) =>
      tx.studioGeneration.update({ where: { id: job.generationId }, data: { status: 'running', startedAt: new Date() } }),
    );
    const spent: LlmUsage[] = [];
    try {
      const { plan, usage } = await this.ai.planCarousel(job.plan);
      spent.push(usage);
      const draw = async (index: number, coverUrl: string | null) => {
        const result = await this.ai.generateCarouselSlide({ brief: job.brief, plan, index, coverUrl });
        spent.push(result.usage);
        const stored = await this.storage.uploadImage(result.image.bytes, result.image.mediaType, generatedFolder(job.workspaceId));
        const { headline, body } = plan.slides[index]!;
        return { ...stored, index, headline, body, mediaType: result.image.mediaType, model: result.usage.model, costUsd: result.usage.costUsd, prompt: result.prompt, promptVersion: result.promptVersion };
      };

      const cover = await draw(0, null);
      const results = await Promise.allSettled(plan.slides.slice(1).map((_, i) => draw(i + 1, cover.url)));
      const failures = results.flatMap((r) => (r.status === 'rejected' ? [r.reason as unknown] : []));
      for (const failure of failures) {
        this.logger.warn(`Carousel ${job.generationId} slide failed (${failure instanceof Error ? failure.message : 'unknown'})`);
      }
      const slides = [cover, ...results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))];
      const startedAt = Date.now();

      await this.prisma.withTenant(job.workspaceId, async (tx) => {
        const generation = await tx.studioGeneration.update({
          where: { id: job.generationId },
          data: {
            status: 'succeeded',
            prompt: cover.prompt,
            promptVersion: cover.promptVersion,
            // The words on each slide, so the caption writer can be told the whole story.
            concepts: slides.map(({ url, headline, body }) => ({ url, headline, body })),
            promptTokens: spent.reduce((sum, u) => sum + u.promptTokens, 0),
            completionTokens: spent.reduce((sum, u) => sum + u.completionTokens, 0),
            costUsd: totalCost(spent),
            errorCode: failures.length > 0 ? failureCode(failures[0]) : null,
            message: failures.length > 0 ? `We made ${slides.length} of ${plan.slides.length} slides. ${messageFor(failures[0])}` : null,
            finishedAt: new Date(),
          },
        });
        const outputs = await tx.studioOutput.createManyAndReturn({
          data: slides.map((slide) => ({
            workspaceId: job.workspaceId,
            generationId: job.generationId,
            url: slide.url,
            mediaType: slide.mediaType,
            width: slide.width,
            height: slide.height,
            model: slide.model,
            costUsd: slide.costUsd,
            // Outputs are read oldest first, so this is what keeps the slides in order.
            createdAt: new Date(startedAt + slide.index),
          })),
        });
        await this.assets.recordGenerated(tx, {
          workspaceId: job.workspaceId,
          brandId: generation.brandId,
          createdByUserId: generation.createdByUserId,
          outputs,
        });
      });
    } finally {
      // Whatever answered was billed by the provider, finished carousel or not.
      await this.credits.meter({
        workspaceId: job.workspaceId,
        feature: 'image',
        costUsd: spent.reduce((sum, usage) => sum + costOf(usage), 0),
        key: `image:${job.generationId}`,
        referenceId: job.generationId,
      });
    }
  }
}
