import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { ZodType, ZodTypeDef } from 'zod';
import type { Env } from '@/config';
import type { EvidencePage } from './tasks/profile-extract/evidence';
import {
  ImagePort,
  LlmError,
  LlmPort,
  type ChatMessage,
  type ConverseResult,
  type EmbedResult,
  type LlmUsage,
  type ToolSpec,
  type WebSearchEngine,
} from '@/infra/llm-providers';
import {
  researchBusiness,
  type BusinessResearchInput,
  type BusinessResearchResult,
} from './tasks/business-research/business-research.task';
import {
  discoverCompetitors,
  type CompetitorDiscoveryInput,
  type CompetitorDiscoveryResult,
} from './tasks/competitors-discover/competitors-discover.task';
import {
  ImageGenerationFailed,
  generateImage,
  generateWithFallback,
  type ComposedImageRequest,
  type ImageAttempt,
  type ImageGenerateResult,
} from './tasks/image-generate/image-generate.task';
import {
  composeKeyframePrompt,
  composePortraitPrompt,
  type ReelKeyframeBrief,
  type ReelPortraitBrief,
} from './tasks/reel/reel-image-prompt';
import { planCarousel, type CarouselPlanInput, type CarouselPlanResult } from './tasks/carousel/carousel-plan.task';
import { CAROUSEL_SLIDE_PROMPT_VERSION, composeSlidePrompt, type CarouselSlideRequest } from './tasks/carousel/carousel-slide-prompt';
import type { ImageBrief } from './tasks/image-generate/image-prompt';
import { conceptImages, type ImageConceptInput, type ImageConceptResult } from './tasks/image-concept/image-concept.task';
import { extractProducts, type ProductExtractResult } from './tasks/products-extract/products-extract.task';
import { extractProfileFields, type ProfileExtractInput, type ProfileExtractResult } from './tasks/profile-extract/profile-extract.task';
import { proposeReelIdeas, type ReelIdeasInput, type ReelIdeasResult } from './tasks/reel/reel-ideas.task';
import {
  rewriteReelScene,
  writeReelStoryboard,
  type ReelSceneRewriteInput,
  type ReelStoryboardInput,
} from './tasks/reel/reel-storyboard.task';
import { findReelTrends, type ReelTrendsInput, type ReelTrendsResult } from './tasks/reel/reel-trends.task';
import { loadStoryboardDirectorGuidance } from './tasks/reel/video-director-prompt';
import { writeDailyIdeas, type DailyIdeasResult } from './tasks/ideas/daily-ideas.task';
import type { DailyIdeasInput } from './tasks/ideas/daily-ideas-prompt';
import { writeCaptions, type CaptionInput, type CaptionResult } from './tasks/caption/caption.task';
import { writeStrategy, type StrategyResult } from './tasks/strategy/strategy.task';
import type { StrategyInput } from './tasks/strategy/strategy-prompt';
import type { ModelTier } from './tasks/task-definition';
import { CAPTION_TASKS, CONVERSE_TASKS, IDEA_TASKS, IMAGE_TASKS, REEL_TASKS, STRATEGY_TASKS, STRUCTURED_TASKS, type ConverseTask, type StructuredTask } from './tasks/task-routing';

// ADR 0002: vectors are halfvec(1024).
export const EMBEDDING_DIMENSIONS = 1024;
export const DEFAULT_USD_TO_INR_RATE = 100.225;

const CONVERSE_MAX_OUTPUT_TOKENS = 2_000;

export type RunUsageListener = (task: string, usage: LlmUsage) => void;

// Cache and reasoning counts for the log line; 'n/a' where the gateway sent nothing. Logging only:
// nothing here changes what is sent to the provider or what is charged.
function providerDetail(usage: LlmUsage): string {
  const count = (value: number | null | undefined) => (value === null || value === undefined ? 'n/a' : String(value));
  return ` cached=${count(usage.cachedTokens)} cache_write=${count(usage.cacheWriteTokens)} reasoning=${count(usage.reasoningTokens)}`;
}

export interface EmbedOptions {
  runId?: string;
}

export type ConverseRoute = 'fast' | 'reasoning';

export interface ConverseInput {
  messages: ChatMessage[];
  tools: ToolSpec[];
  onText?: (text: string) => void;
  signal?: AbortSignal;
  runId?: string;
  route?: ConverseRoute;
}

export interface StructuredInput<T> {
  system: string;
  user: string;
  schemaName: string;
  // Strict JSON schema sent to the model; `schema` re-validates what comes back.
  jsonSchema: Record<string, unknown>;
  schema: ZodType<T, ZodTypeDef, unknown>;
  maxOutputTokens: number;
  timeoutMs?: number;
  runId?: string;
}

// The single door to models. Callers ask for a task; which model serves it is
// configuration (ADR 0004), never a caller's choice.
@Injectable()
export class AiService {
  private readonly logger = new Logger(AiService.name);
  private readonly extractModel: string;
  readonly embeddingModel: string;
  readonly copilotHybridRouting: boolean;
  readonly usdToInrRate: number;
  private readonly tierModels: Record<ModelTier, string | undefined>;
  private readonly search: { search: string; engine: WebSearchEngine };
  private readonly imageModels: readonly string[];
  private readonly runUsageListeners = new Map<string, Set<RunUsageListener>>();
  private readonly storyboardDirectorGuidance?: string;

  constructor(
    private readonly llm: LlmPort,
    private readonly images: ImagePort,
    config: ConfigService<Env, true>,
  ) {
    this.imageModels = config.get('OPENROUTER_MODEL_IMAGE', { infer: true });
    if (config.get('REEL_STORYBOARD_DIRECTOR_ENABLED', { infer: true })) {
      this.storyboardDirectorGuidance = loadStoryboardDirectorGuidance();
    }
    this.extractModel = config.get('OPENROUTER_MODEL_EXTRACT', { infer: true });
    this.embeddingModel = config.get('OPENROUTER_MODEL_EMBED', { infer: true });
    this.copilotHybridRouting = Boolean(config.get('COPILOT_HYBRID_ROUTING', { infer: true }));
    this.usdToInrRate = Number(config.get('USD_TO_INR_RATE', { infer: true })) || DEFAULT_USD_TO_INR_RATE;
    const reasoning = config.get('OPENROUTER_MODEL_REASONING', { infer: true });
    const fast = config.get('OPENROUTER_MODEL_FAST', { infer: true });
    this.search = {
      search: config.get('OPENROUTER_MODEL_SEARCH', { infer: true }),
      engine: config.get('OPENROUTER_SEARCH_ENGINE', { infer: true }),
    };
    this.tierModels = {
      reasoning,
      writing: fast,
      classification: fast,
      vision: undefined,
      image: undefined,
      speech: undefined,
    };
  }

  get available(): boolean {
    return this.llm.available;
  }

  onRunUsage(runId: string, listener: RunUsageListener): () => void {
    let listeners = this.runUsageListeners.get(runId);
    if (!listeners) {
      listeners = new Set();
      this.runUsageListeners.set(runId, listeners);
    }
    listeners.add(listener);
    return () => {
      const current = this.runUsageListeners.get(runId);
      if (!current) return;
      current.delete(listener);
      if (current.size === 0) this.runUsageListeners.delete(runId);
    };
  }

  private emitRunUsage(runId: string | undefined, task: string, usage: LlmUsage): void {
    if (!runId) return;
    const listeners = this.runUsageListeners.get(runId);
    if (!listeners) return;
    for (const listener of listeners) listener(task, usage);
  }

  suggestProfile(input: ProfileExtractInput): Promise<ProfileExtractResult> {
    return extractProfileFields(this.llm, this.extractModel, input);
  }

  suggestProducts(input: { pages: EvidencePage[]; brandName: string }): Promise<ProductExtractResult | null> {
    return extractProducts(this.llm, this.extractModel, input);
  }

  // Web-search-backed (ADR 0007); the caller enforces that it runs once per workspace.
  async discoverCompetitors(input: CompetitorDiscoveryInput): Promise<CompetitorDiscoveryResult> {
    const started = Date.now();
    try {
      const result = await discoverCompetitors(
        this.llm,
        { plan: this.modelFor('classification'), rank: this.modelFor('reasoning'), ...this.search },
        input,
      );
      this.logCall('competitors.discover', result.usage, Date.now() - started, null);
      return result;
    } catch (error) {
      this.logFailure('competitors.discover', this.tierModels.reasoning ?? this.search.search, Date.now() - started, error);
      throw error;
    }
  }

  // Web-search-backed (ADR 0007): fills a profile for a business that has no website.
  researchBusiness(input: BusinessResearchInput): Promise<BusinessResearchResult> {
    return this.timed('business.research', this.search.search, () =>
      researchBusiness(this.llm, { model: this.search.search, engine: this.search.engine }, input),
    );
  }

  get imagesAvailable(): boolean {
    return this.images.available;
  }

  // One image for a brief, from the first configured model that succeeds.
  generateImage(brief: ImageBrief): Promise<ImageGenerateResult> {
    return this.logged('image.generate', () => generateImage(this.images, this.imageModels, brief));
  }

  planCarousel(input: CarouselPlanInput): Promise<CarouselPlanResult> {
    const tier = IMAGE_TASKS['carousel.plan'];
    return this.timed('carousel.plan', this.tierModels[tier] ?? 'unconfigured', () => planCarousel(this.llm, this.modelFor(tier), input));
  }

  generateCarouselSlide(request: CarouselSlideRequest): Promise<ImageGenerateResult> {
    return this.drawWithFallback({
      task: 'image.carousel',
      ...composeSlidePrompt(request),
      aspectRatio: request.brief.aspectRatio,
      promptVersion: CAROUSEL_SLIDE_PROMPT_VERSION,
    });
  }

  // The creative director step (ADR 0015): one concept per image, each from a different recipe.
  conceptImages(input: ImageConceptInput): Promise<ImageConceptResult> {
    const tier = IMAGE_TASKS['image.concept'];
    return this.timed('image.concept', this.tierModels[tier] ?? 'unconfigured', () =>
      conceptImages(this.llm, this.modelFor(tier), input),
    );
  }

  private drawWithFallback(request: ComposedImageRequest): Promise<ImageGenerateResult> {
    return this.logged(request.task, () => generateWithFallback(this.images, this.imageModels, request));
  }

  private async logged(task: string, run: () => Promise<ImageGenerateResult>): Promise<ImageGenerateResult> {
    try {
      const result = await run();
      for (const attempt of result.attempts) this.logAttempt(task, attempt);
      return result;
    } catch (error) {
      if (error instanceof ImageGenerationFailed) for (const attempt of error.attempts) this.logAttempt(task, attempt);
      throw error;
    }
  }

  // Public reel trends for a category and market, from one web search (ADR 0007).
  findReelTrends(input: ReelTrendsInput): Promise<ReelTrendsResult> {
    return this.timed('reel.trends', this.search.search, () =>
      findReelTrends(this.llm, { model: this.search.search, engine: this.search.engine }, input),
    );
  }

  proposeReelIdeas(input: ReelIdeasInput): Promise<ReelIdeasResult> {
    const tier = REEL_TASKS['reel.ideas'];
    return this.timed('reel.ideas', this.tierModels[tier] ?? 'unconfigured', () =>
      proposeReelIdeas(this.llm, this.modelFor(tier), input),
    );
  }

  writeDailyIdeas(input: DailyIdeasInput): Promise<DailyIdeasResult> {
    const tier = IDEA_TASKS['ideas.daily'];
    return this.timed('ideas.daily', this.tierModels[tier] ?? 'unconfigured', () =>
      writeDailyIdeas(this.llm, this.modelFor(tier), input),
    );
  }

  writeStrategy(input: StrategyInput): Promise<StrategyResult> {
    const tier = STRATEGY_TASKS['strategy.generate'];
    return this.timed('strategy.generate', this.tierModels[tier] ?? 'unconfigured', () =>
      writeStrategy(this.llm, this.modelFor(tier), input),
    );
  }

  writeCaptions(input: CaptionInput): Promise<CaptionResult> {
    const tier = CAPTION_TASKS['caption.generate'];
    return this.timed('caption.generate', this.tierModels[tier] ?? 'unconfigured', () =>
      writeCaptions(this.llm, this.modelFor(tier), input),
    );
  }

  writeReelStoryboard(input: ReelStoryboardInput): ReturnType<typeof writeReelStoryboard> {
    const tier = REEL_TASKS['reel.storyboard'];
    // Director guidance is off unless REEL_STORYBOARD_DIRECTOR_ENABLED is set; its calls are named apart in telemetry.
    const guidance = this.storyboardDirectorGuidance;
    return this.timed(guidance ? 'reel.storyboard.director' : 'reel.storyboard', this.tierModels[tier] ?? 'unconfigured', () =>
      writeReelStoryboard(this.llm, this.modelFor(tier), input, guidance),
    );
  }

  rewriteReelScene(input: ReelSceneRewriteInput): ReturnType<typeof rewriteReelScene> {
    const tier = REEL_TASKS['reel.scene.rewrite'];
    return this.timed('reel.scene.rewrite', this.tierModels[tier] ?? 'unconfigured', () =>
      rewriteReelScene(this.llm, this.modelFor(tier), input),
    );
  }

  generateReelPortrait(brief: ReelPortraitBrief): Promise<ImageGenerateResult> {
    return this.drawWithFallback(composePortraitPrompt(brief));
  }

  generateReelKeyframe(brief: ReelKeyframeBrief): Promise<ImageGenerateResult> {
    return this.drawWithFallback(composeKeyframePrompt(brief));
  }

  async embed(texts: string[], options?: EmbedOptions): Promise<EmbedResult> {
    const started = Date.now();
    try {
      const result = await this.llm.embed({
        task: 'embed.text',
        model: this.embeddingModel,
        inputs: texts,
        dimensions: EMBEDDING_DIMENSIONS,
      });
      this.logCall('embed.text', result.usage, Date.now() - started, null, options?.runId);
      return result;
    } catch (error) {
      this.logFailure('embed.text', this.embeddingModel, Date.now() - started, error, options?.runId);
      throw error;
    }
  }

  // One streamed, tool-calling turn of a conversation.
  async converse(task: ConverseTask, input: ConverseInput): Promise<ConverseResult> {
    const started = Date.now();
    const tier: ModelTier = input.route === 'fast' ? 'writing' : input.route === 'reasoning' ? 'reasoning' : CONVERSE_TASKS[task];
    let firstTextMs: number | null = null;
    try {
      const result = await this.llm.converse({
        task,
        model: this.modelFor(tier),
        messages: input.messages,
        tools: input.tools,
        maxOutputTokens: CONVERSE_MAX_OUTPUT_TOKENS,
        onText: (text) => {
          firstTextMs ??= Date.now() - started;
          input.onText?.(text);
        },
        signal: input.signal,
      });
      this.logCall(task, result.usage, Date.now() - started, firstTextMs, input.runId);
      return result;
    } catch (error) {
      this.logFailure(task, this.tierModels[tier] ?? 'unconfigured', Date.now() - started, error, input.runId);
      throw error;
    }
  }

  // A small structured answer, validated before it is returned.
  async structured<T>(task: StructuredTask, input: StructuredInput<T>): Promise<{ data: T; usage: LlmUsage }> {
    const started = Date.now();
    const tier = STRUCTURED_TASKS[task];
    try {
      const response = await this.llm.generateStructured({
        task,
        model: this.modelFor(tier),
        system: input.system,
        user: input.user,
        schemaName: input.schemaName,
        jsonSchema: input.jsonSchema,
        maxOutputTokens: input.maxOutputTokens,
        timeoutMs: input.timeoutMs,
      });
      const parsed = input.schema.safeParse(response.data);
      if (!parsed.success) {
        throw new LlmError('invalid_output', `The ${task} answer did not match its schema`, {
          model: response.usage.model,
          generationId: response.usage.generationId ?? null,
          usage: response.usage,
        });
      }
      this.logCall(task, response.usage, Date.now() - started, null, input.runId);
      return { data: parsed.data, usage: response.usage };
    } catch (error) {
      this.logFailure(task, this.tierModels[tier] ?? 'unconfigured', Date.now() - started, error, input.runId);
      throw error;
    }
  }

  private async timed<T extends { usage: LlmUsage }>(task: string, model: string, run: () => Promise<T>): Promise<T> {
    const started = Date.now();
    try {
      const result = await run();
      this.logCall(task, result.usage, Date.now() - started, null);
      return result;
    } catch (error) {
      this.logFailure(task, model, Date.now() - started, error);
      throw error;
    }
  }

  // One line per model call: never prompt or answer text, only what it cost and how long it took.
  private logCall(task: string, usage: LlmUsage, latencyMs: number, firstTextMs: number | null, runId?: string): void {
    this.emitRunUsage(runId, task, usage);
    const cost = usage.costUsd === null ? 'n/a' : `$${usage.costUsd.toFixed(5)}`;
    const firstText = firstTextMs === null ? '' : ` first_text=${firstTextMs}ms`;
    const run = runId ? ` run=${runId}` : '';
    const gen = usage.generationId ?? 'n/a';
    this.logger.log(
      `${task}${run} model=${usage.model} latency=${latencyMs}ms${firstText} tokens=${usage.promptTokens}+${usage.completionTokens} cost=${cost} gen=${gen}${providerDetail(usage)}`,
    );
  }

  // Never invents zero cost when provider usage is absent; logs only safe metadata.
  private logFailure(task: string, model: string, latencyMs: number, error: unknown, runId?: string): void {
    const reason = error instanceof LlmError ? error.reason : 'unknown';
    const detail = error instanceof LlmError ? error.detail : undefined;
    if (detail?.usage) this.emitRunUsage(runId, task, detail.usage);
    const resolvedModel = detail?.model ?? model;
    const run = runId ? ` run=${runId}` : '';
    const gen = detail?.generationId ?? 'n/a';
    const tokens = detail?.usage ? `${detail.usage.promptTokens}+${detail.usage.completionTokens}` : 'n/a';
    const cost =
      detail?.usage?.costUsd !== null && detail?.usage?.costUsd !== undefined
        ? `$${detail.usage.costUsd.toFixed(5)}`
        : 'n/a';
    this.logger.warn(
      `${task}${run} model=${resolvedModel} latency=${latencyMs}ms failed=${reason} tokens=${tokens} cost=${cost} gen=${gen}`,
    );
  }

  private logAttempt(task: string, attempt: ImageAttempt): void {
    if (attempt.usage) {
      this.logCall(task, attempt.usage, attempt.latencyMs, null);
      return;
    }
    this.logger.warn(`${task} model=${attempt.model} latency=${attempt.latencyMs}ms failed=${attempt.failure}`);
  }

  private modelFor(tier: ModelTier): string {
    const model = this.tierModels[tier];
    if (!model) throw new LlmError('unavailable', `No model is configured for the ${tier} tier`);
    return model;
  }
}
