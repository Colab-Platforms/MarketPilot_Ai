export const env = {
  apiUrl: process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:4000/v1',
  metaPixelId: process.env.NEXT_PUBLIC_META_PIXEL_ID,
} as const;
