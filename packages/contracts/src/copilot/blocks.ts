import { z } from 'zod';
import { imageFormatSchema } from '../studio/image';

// Typed UI the copilot can show beside its text. The model never emits HTML; the server builds
// these from tool results and the web app renders each type with its own component.

export const sourcesBlockSchema = z.object({
  type: z.literal('sources'),
  items: z
    .array(
      z.object({
        title: z.string(),
        url: z.string().nullable(),
        // 'page' for website text, otherwise the kind of record ('product', 'profile:brand', ...).
        kind: z.string(),
      }),
    )
    .max(10),
});

export const approvalChangeSchema = z.object({
  label: z.string(),
  before: z.string().nullable(),
  after: z.string().nullable(),
});

export const approvalStatusSchema = z.enum(['pending', 'approved', 'rejected', 'executed', 'failed']);
export type ApprovalStatus = z.infer<typeof approvalStatusSchema>;

export const approvalBlockSchema = z.object({
  type: z.literal('approval'),
  actionId: z.string().uuid(),
  title: z.string(),
  summary: z.string(),
  changes: z.array(approvalChangeSchema),
  credits: z.number().int().nonnegative(),
  status: approvalStatusSchema,
});

// A studio job started from chat. The web app follows its progress through the studio API,
// so the block itself never goes stale when the job finishes.
export const imageGenerationBlockSchema = z.object({
  type: z.literal('image_generation'),
  generationId: z.string().uuid(),
  format: imageFormatSchema,
  variants: z.number().int().min(1),
});

// An image the owner attached to their message. Saved with it, so later turns and a reopened
// chat still know which image was meant.
export const selectedImageBlockSchema = z.object({
  type: z.literal('selected_image'),
  imageId: z.string().uuid(),
  url: z.string().url(),
  label: z.string().max(200),
  // The settings the image was made with, as the model reads them.
  details: z.string().max(8000),
});

export const modelUsageBreakdownSchema = z.object({
  model: z.string(),
  promptTokens: z.number().int().nonnegative(),
  completionTokens: z.number().int().nonnegative(),
  costUsd: z.number().nonnegative().nullable(),
  costInr: z.number().nonnegative().nullable(),
  calls: z.number().int().positive(),
});

// Measured actual cost and token breakdown of a completed copilot run, correlated by runId.
export const runCostBlockSchema = z.object({
  type: z.literal('run_cost'),
  runId: z.string(),
  promptTokens: z.number().int().nonnegative(),
  completionTokens: z.number().int().nonnegative(),
  costUsd: z.number().nonnegative().nullable(),
  costInr: z.number().nonnegative().nullable(),
  models: z.array(modelUsageBreakdownSchema),
});

export const uiBlockSchema = z.discriminatedUnion('type', [
  selectedImageBlockSchema,
  sourcesBlockSchema,
  approvalBlockSchema,
  imageGenerationBlockSchema,
  runCostBlockSchema,
]);

export type SelectedImageBlock = z.infer<typeof selectedImageBlockSchema>;
export type SourcesBlock = z.infer<typeof sourcesBlockSchema>;
export type ApprovalBlock = z.infer<typeof approvalBlockSchema>;
export type ImageGenerationBlock = z.infer<typeof imageGenerationBlockSchema>;
export type ModelUsageBreakdown = z.infer<typeof modelUsageBreakdownSchema>;
export type RunCostBlock = z.infer<typeof runCostBlockSchema>;
export type UiBlock = z.infer<typeof uiBlockSchema>;
