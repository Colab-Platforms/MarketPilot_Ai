import { Injectable, Logger } from '@nestjs/common';
import { PrismaService } from '@/infra/prisma';
import { MediaStoragePort, type StoredImage, MEDIA_ROOTS } from '@/infra/storage';
import {
  AiService,
  IMAGE_CONCEPT_PROMPT_VERSION,
  LlmError,
  type DesignRecipe,
  type ImageBrief,
  type ImageConcept,
  type LlmFailure,
  type LlmUsage,
} from '@/modules/ai';
import { AssetsService } from '@/modules/assets';
import { CreditService, costOf } from '@/modules/billing';

export interface ImageJob {
  generationId: string;
  workspaceId: string;
  brief: ImageBrief;
  variants: number;
  // Recipes the creative director may choose from (ADR 0015). Empty skips that step.
  candidates: DesignRecipe[];
}

interface Produced extends StoredImage {
  mediaType: string;
  model: string;
  costUsd: number | null;
  recipeId: string | null;
}

const FAILURE_MESSAGES: Partial<Record<LlmFailure, string>> = {
  rate_limited: 'Many images are being made right now. Try again in a minute.',
  timeout: 'The image took too long to make. Try again.',
  invalid_output: 'The image model could not make this image. Try describing it differently.',
};
const SERVICE_DOWN = 'Image creation is not available right now. Try again later.';
const GENERIC_FAILURE = 'We could not create the image. Try again.';
const ACCOUNT_FAILURES: ReadonlySet<LlmFailure> = new Set(['auth', 'insufficient_credits', 'unavailable', 'no_provider']);

export const generatedFolder = (workspaceId: string) => `${MEDIA_ROOTS.generated}/${workspaceId}`;

// Runs one image generation to the end in this process (no queue yet, like the website scan):
// every variant in parallel, each stored as soon as it exists, then the job is closed.
@Injectable()
export class ImageJobRunner {
  private readonly logger = new Logger(ImageJobRunner.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly storage: MediaStoragePort,
    private readonly assets: AssetsService,
    private readonly credits: CreditService,
  ) {}

  async run(job: ImageJob): Promise<void> {
    await this.prisma.withTenant(job.workspaceId, (tx) =>
      tx.studioGeneration.update({ where: { id: job.generationId }, data: { status: 'running', startedAt: new Date() } }),
    );

    // Usage is recorded as soon as a model answers, so a failed upload still shows what it cost.
    const spent: LlmUsage[] = [];
    const prompt: { text?: string; version?: string } = {};
    const concepts = await this.conceptsFor(job, spent);
    const results = await Promise.allSettled(
      Array.from({ length: job.variants }, async (_, index) => {
        const concept = concepts[index] ?? null;
        const result = await this.ai.generateImage(withConcept({ ...job.brief, option: { index, of: job.variants } }, concept, job.candidates));
        spent.push(result.usage);
        // Option 1's prompt is kept (others differ only by their fixed direction line); any
        // option's will do if the first one failed.
        if (index === 0 || !prompt.text) prompt.text = result.prompt;
        prompt.version = result.promptVersion;
        return this.store(job.workspaceId, result.image.bytes, result.image.mediaType, result.usage, concept?.recipeId ?? null);
      }),
    );

    await this.chargeSpent(job, spent);
    const produced = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
    const failures = results.flatMap((r) => (r.status === 'rejected' ? [r.reason as unknown] : []));
    for (const failure of failures) this.logFailure(job.generationId, failure);

    await this.prisma.withTenant(job.workspaceId, async (tx) => {
      const generation = await tx.studioGeneration.update({
        where: { id: job.generationId },
        data: {
          status: produced.length > 0 ? 'succeeded' : 'failed',
          prompt: prompt.text ?? null,
          promptVersion: prompt.version ?? null,
          concepts: concepts.map((c) => ({ ...c, promptVersion: IMAGE_CONCEPT_PROMPT_VERSION })),
          promptTokens: spent.reduce((sum, u) => sum + u.promptTokens, 0),
          completionTokens: spent.reduce((sum, u) => sum + u.completionTokens, 0),
          costUsd: totalCost(spent),
          errorCode: failures.length > 0 ? failureCode(failures[0]) : null,
          message: closingMessage(produced.length, job.variants, failures[0]),
          finishedAt: new Date(),
        },
      });
      if (produced.length === 0) return;
      const outputs = await tx.studioOutput.createManyAndReturn({
        data: produced.map((p) => ({
          workspaceId: job.workspaceId,
          generationId: job.generationId,
          url: p.url,
          mediaType: p.mediaType,
          width: p.width,
          height: p.height,
          model: p.model,
          costUsd: p.costUsd,
          recipeId: p.recipeId,
        })),
      });
      await this.assets.recordGenerated(tx, {
        workspaceId: job.workspaceId,
        brandId: generation.brandId,
        createdByUserId: generation.createdByUserId,
        outputs,
      });
    });
  }

  // Failed options still cost what the provider billed, so every model call that answered is charged.
  private async chargeSpent(job: ImageJob, spent: LlmUsage[]): Promise<void> {
    const costUsd = spent.reduce((sum, usage) => sum + costOf(usage), 0);
    await this.credits.meter({
      workspaceId: job.workspaceId,
      feature: 'image',
      costUsd,
      key: `image:${job.generationId}`,
      referenceId: job.generationId,
    });
  }

  // Closes a job that could not start, so the owner never sees it spin forever.
  async fail(workspaceId: string, generationId: string, error: unknown): Promise<void> {
    this.logFailure(generationId, error);
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.studioGeneration.updateMany({
        where: { id: generationId, status: { in: ['queued', 'running'] } },
        data: { status: 'failed', errorCode: failureCode(error), message: messageFor(error), finishedAt: new Date() },
      }),
    );
  }

  // The creative director's concepts, one per option. It is an improvement, not a requirement:
  // if it fails, the images are still made with the fixed layouts.
  private async conceptsFor(job: ImageJob, spent: LlmUsage[]): Promise<ImageConcept[]> {
    if (job.candidates.length === 0 || !this.ai.available) return [];
    try {
      const result = await this.ai.conceptImages({ brief: job.brief, candidates: job.candidates, count: job.variants });
      spent.push(result.usage);
      return result.concepts;
    } catch (error) {
      this.logger.warn(`Image concepts for ${job.generationId} failed (${error instanceof LlmError ? error.reason : 'unknown'}); using layouts`);
      return [];
    }
  }

  private async store(workspaceId: string, bytes: Buffer, mediaType: string, usage: LlmUsage, recipeId: string | null): Promise<Produced> {
    const stored = await this.storage.uploadImage(bytes, mediaType, generatedFolder(workspaceId));
    return { ...stored, mediaType, model: usage.model, costUsd: usage.costUsd, recipeId };
  }

  private logFailure(generationId: string, error: unknown): void {
    const detail = error instanceof LlmError ? `${error.reason}: ${error.message}` : error instanceof Error ? error.message : 'unknown';
    this.logger.warn(`Image generation ${generationId} variant failed (${detail})`);
  }
}

// The owner's own headline always wins; the concept's is used only when they gave none.
export function withConcept(brief: ImageBrief, concept: ImageConcept | null, recipes: DesignRecipe[]): ImageBrief {
  const recipe = concept ? recipes.find((r) => r.id === concept.recipeId) : undefined;
  if (!concept || !recipe) return { ...brief, concept: null };
  return {
    ...brief,
    concept: {
      recipeId: recipe.id,
      name: recipe.name,
      direction: recipe.direction,
      scene: concept.scene,
      textTreatment: concept.textTreatment,
    },
    text: { ...brief.text, headline: brief.text.headline ?? concept.headline },
  };
}

export function totalCost(usages: LlmUsage[]): number | null {
  const known = usages.flatMap((u) => (u.costUsd === null ? [] : [u.costUsd]));
  return known.length > 0 ? known.reduce((sum, c) => sum + c, 0) : null;
}

export function failureCode(error: unknown): string {
  return error instanceof LlmError ? error.reason : 'storage';
}

export function messageFor(error: unknown): string {
  if (!(error instanceof LlmError)) return GENERIC_FAILURE;
  if (ACCOUNT_FAILURES.has(error.reason)) return SERVICE_DOWN;
  return FAILURE_MESSAGES[error.reason] ?? GENERIC_FAILURE;
}

function closingMessage(made: number, asked: number, firstFailure: unknown): string | null {
  if (made === asked) return null;
  if (made === 0) return messageFor(firstFailure);
  return `We made ${made} of ${asked} images. ${messageFor(firstFailure)}`;
}
