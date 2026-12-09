import { z } from 'zod';

export const connectionPlatformSchema = z.enum(['instagram', 'facebook']);

export const connectionStatusSchema = z.enum(['connected', 'expired', 'revoked']);

// What the browser may see about a connected account. Tokens never appear here.
export const connectionSchema = z.object({
  id: z.string().uuid(),
  platform: connectionPlatformSchema,
  name: z.string(),
  username: z.string().nullable(),
  pictureUrl: z.string().nullable(),
  status: connectionStatusSchema,
  connectedAt: z.string().datetime(),
});

export const connectionListSchema = z.object({
  // False until the Meta app credentials are configured on the server.
  available: z.boolean(),
  connections: z.array(connectionSchema),
});

export const connectStartSchema = z.object({ url: z.string().url() });

export type ConnectionPlatform = z.infer<typeof connectionPlatformSchema>;
export type Connection = z.infer<typeof connectionSchema>;
export type ConnectionList = z.infer<typeof connectionListSchema>;
export type ConnectStart = z.infer<typeof connectStartSchema>;
