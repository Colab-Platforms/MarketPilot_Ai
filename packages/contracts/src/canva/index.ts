import { z } from 'zod';
import { assetSchema } from '../assets';

// The scopes this integration asks Canva for. Each is needed by a later step: uploads, designs and exports.
export const CANVA_SCOPES = [
  'asset:read',
  'asset:write',
  'design:content:read',
  'design:content:write',
  'design:meta:read',
] as const;

export const canvaStatusSchema = z.object({
  // False when the server has no Canva credentials or no storage for connections.
  available: z.boolean(),
  status: z.enum(['none', 'connected', 'needs_reconnect']),
  connectedAt: z.string().nullable(),
});
export type CanvaStatus = z.infer<typeof canvaStatusSchema>;

export const canvaConnectStartSchema = z.object({ url: z.string().url() });
export type CanvaConnectStart = z.infer<typeof canvaConnectStartSchema>;

export const canvaImportRequestSchema = z.object({ assetId: z.string().uuid() }).strict();
export type CanvaImportRequest = z.infer<typeof canvaImportRequestSchema>;

// The session the design is kept under, and Canva's editor address for it. The address is Canva's own temporary link:
// it is returned only here and on reopen, and never stored by MarketPilot. Canva's design ID is never returned.
export const canvaImportResultSchema = z.object({
  sessionId: z.string().uuid(),
  editUrl: z.string().url(),
});
export type CanvaImportResult = z.infer<typeof canvaImportResultSchema>;

// The edited design, saved to the Library as a new asset. The original picture is never changed.
export const canvaSaveResultSchema = z.object({ asset: assetSchema });
export type CanvaSaveResult = z.infer<typeof canvaSaveResultSchema>;

export const CANVA_IDEMPOTENCY_KEY_MAX = 100;
// The client sends this in the Idempotency-Key header when it creates a design. A retry with the same key returns the
// session it already made, so a repeated request never creates a second Canva design.
export const canvaIdempotencyKeySchema = z.string().trim().min(1).max(CANVA_IDEMPOTENCY_KEY_MAX);
export const canvaSessionStatusSchema = z.enum(['active', 'removed', 'unavailable']);
export type CanvaSessionStatus = z.infer<typeof canvaSessionStatusSchema>;

export const canvaSessionSchema = z.object({
  id: z.string().uuid(),
  status: canvaSessionStatusSchema,
  assetId: z.string().uuid().nullable(),
  createdAt: z.string(),
  // MarketPilot's estimate. Canva does not say when its 30 days begin.
  linkValidUntil: z.string(),
  // The Library picture this session saved, once a save has succeeded. Null until then.
  resultAssetId: z.string().uuid().nullable(),
  lastOpenedAt: z.string().nullable(),
  removedAt: z.string().nullable(),
});
export type CanvaSession = z.infer<typeof canvaSessionSchema>;

export const canvaSessionListSchema = z.object({
  items: z.array(canvaSessionSchema),
  nextCursor: z.string().nullable(),
});
export type CanvaSessionList = z.infer<typeof canvaSessionListSchema>;

export const canvaSessionOpenResultSchema = z.object({ editUrl: z.string().url() });
export type CanvaSessionOpenResult = z.infer<typeof canvaSessionOpenResultSchema>;
