import { z } from 'zod';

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
