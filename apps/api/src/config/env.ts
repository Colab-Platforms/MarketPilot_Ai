import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  API_PORT: z.coerce.number().int().default(4000),
  WEB_ORIGIN: z.string().url(),
  // Reverse proxies in front of the API. Needed for the real visitor address used by sign-in limits.
  TRUST_PROXY_HOPS: z.coerce.number().int().min(0).default(0),
  DATABASE_URL: z.string().url(),
  // Optional until queues and caching ship; without it no Redis connection is attempted.
  REDIS_URL: z.string().url().optional(),
  JWT_ACCESS_SECRET: z.string().min(32),
  JWT_REFRESH_SECRET: z.string().min(32),
  // Email via Resend. Without a key, non-production logs messages instead of sending.
  RESEND_API_KEY: z.string().min(1).optional(),
  EMAIL_FROM: z.string().min(3).default('MarketPilot <onboarding@resend.dev>'),
  // false marks new accounts verified at sign-up and sends no code. Warned about in production.
  EMAIL_VERIFICATION_REQUIRED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  // LLM gateway (ADR 0004). Without a key the AI steps are skipped.
  OPENROUTER_API_KEY: z.string().min(1).optional(),
  OPENROUTER_BASE_URL: z.string().url().default('https://openrouter.ai/api/v1'),
  OPENROUTER_MODEL_EXTRACT: z.string().min(1).default('anthropic/claude-haiku-5.5'),
  OPENROUTER_MODEL_EMBED: z.string().min(1).default('openai/text-embedding-3-large'),
  // Copilot tiers: the tool-calling agent, and the cheap screening, suggestion and summary calls.
  OPENROUTER_MODEL_REASONING: z.string().min(1).default('anthropic/claude-sonnet-5.5'),
  OPENROUTER_MODEL_FAST: z.string().min(1).default('anthropic/claude-haiku-5.5'),
  // Credits (docs/BILLING.md). One credit is this many rupees of our real AI cost.
  CREDIT_VALUE_INR: z.coerce.number().positive().default(5),
  // What the gateway adds on top of provider prices (OpenRouter credit purchase fee).
  PROVIDER_FEE_MULTIPLIER: z.coerce.number().min(1).default(1.055),
  GST_PERCENT: z.coerce.number().min(0).max(40).default(18),
  // Daily USD to INR market rate (ECB data, no key). FX_SEED_USD_INR is used until the first fetch works.
  FX_RATE_URL: z.string().url().default('https://api.frankfurter.dev/v1/latest?base=USD&symbols=INR'),
  FX_SEED_USD_INR: z.coerce.number().positive().default(95),
  // Cashfree Payment Gateway. Payments are off until both are set. Sandbox keys work with CASHFREE_ENV=sandbox.
  CASHFREE_APP_ID: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(1).optional()),
  CASHFREE_SECRET_KEY: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(1).optional()),
  CASHFREE_ENV: z.enum(['sandbox', 'production']).default('sandbox'),
  // Public base URL of this API, used for the webhook Cashfree calls.
  API_PUBLIC_URL: z.string().url().default('http://localhost:4000'),
  // SellBird lead search (docs/LEADS.md). The lead bot is off until the key is set. Server-side only.
  SELLBIRD_URL: z.string().url().default('https://sellbird-t92o.onrender.com'),
  SELLBIRD_API_KEY: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(1).optional()),
  // Where sales inquiries from the enterprise form are emailed.
  SALES_EMAIL: z.preprocess((v) => (v === '' ? undefined : v), z.string().email().optional()),
  // Emails owners before a paid plan ends. Off by default because it writes to real customers.
  RENEWAL_REMINDERS_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  // Help desk (docs/SUPPORT.md). New tickets are emailed here; only the listed accounts can answer them.
  SUPPORT_EMAIL: z.preprocess((v) => (v === '' ? undefined : v), z.string().email().optional()),
  SUPPORT_ADMIN_EMAILS: z
    .string()
    .default('')
    .transform((v) => v.split(',').map((email) => email.trim().toLowerCase()).filter(Boolean)),
  // Opt-in conservative hybrid routing for copilot turns (defaults false; keeps all turns on reasoning).
  COPILOT_HYBRID_ROUTING: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  // INR per USD for billing display (docs/PRICING_COSTS.md: ₹95/USD + 5.5% OpenRouter fee).
  USD_TO_INR_RATE: z.coerce.number().positive().default(100.225),
  // Competitor discovery (ADR 0007): the model that reads each web search, and which search runs.
  OPENROUTER_MODEL_SEARCH: z.string().min(1).default('anthropic/claude-haiku-5.5'),
  OPENROUTER_SEARCH_ENGINE: z.enum(['exa', 'native']).default('exa'),
  // Image generation (ADR 0008): models tried in order, each next one only if the previous fails.
  OPENROUTER_MODEL_IMAGE: z
    .string()
    .default('google/gemini-nano-banana-2.1,google/gemini-3.1-flash-image,google/gemini-3-pro-image')
    .transform((v) => v.split(',').map((m) => m.trim()).filter(Boolean))
    .pipe(z.array(z.string().min(1)).min(1)),
  // Images one workspace may generate in 24 hours. A spend guard until credits (M13) exist.
  STUDIO_DAILY_IMAGE_LIMIT: z.coerce.number().int().min(0).default(40),
  // Times a day's ideas batch may be claimed before it stays failed (docs/DAILY_IDEAS.md).
  IDEA_BATCH_MAX_ATTEMPTS: z.coerce.number().int().min(1).max(10).default(3),
  // Reel portraits and keyframes one workspace may draw in 24 hours (docs/REEL_STUDIO.md).
  STUDIO_DAILY_REEL_IMAGE_LIMIT: z.coerce.number().int().min(0).default(60),
  // Seconds of reel video one workspace may render in 24 hours. A spend guard until credits exist.
  STUDIO_DAILY_REEL_VIDEO_SECONDS: z.coerce.number().int().min(0).default(150),
  REEL_STORYBOARD_DIRECTOR_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  // Video clips (ADR 0011): "route:model" entries tried in order, each next one only if the
  // previous refuses or fails the clip.
  VIDEO_MODELS: z
    .string()
    .default(
      'openrouter:alibaba/wan-3.0,openrouter:bytedance/seedance-2.5,openrouter:kwaivgi/kling-v3.0-std,'
      //openrouter:x-ai/grok-imagine-video-1.5-lite,higgsfield:kling-video/v3.0/std/image-to-video,higgsfield:bytedance/seedance-2.5/image-to-video
    )
    .transform((v) =>
      v
        .split(',')
        .map((entry) => entry.trim())
        .filter(Boolean)
        .map((entry) => {
          const at = entry.indexOf(':');
          return { route: entry.slice(0, at), model: entry.slice(at + 1) };
        }),
    )
    .pipe(z.array(z.object({ route: z.string().min(1), model: z.string().min(1) })).min(1)),
  // Reel assembly (ADR 0012): where the caption font lives, relative to the API's folder, and
  // whether this instance assembles reels (turn off once a worker does it).
  REEL_FONT_DIR: z.string().min(1).default('assets/fonts'),
  REEL_ASSEMBLY_ENABLED: z
    .enum(['true', 'false'])
    .default('true')
    .transform((v) => v === 'true'),
  // Reel background music (ADR 0013), through OpenRouter.
  OPENROUTER_MODEL_MUSIC: z.string().min(1).default('google/lyria-3-clip-preview'),
  // Reel voiceover (ADR 0013). Without it, reels are assembled with music only.
  SARVAM_API_KEY: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(1).optional()),
  // The fallback video route. The console copies it as "keyId:secret".
  HIGGSFIELD_API_KEY: z.string().min(1).optional(),
  HIGGSFIELD_KEY_ID: z.string().min(1).optional(),
  // strict = zero-data-retention providers only. Never relax this in production.
  OPENROUTER_PRIVACY: z.enum(['strict', 'standard']).default('strict'),
  // Explicit prompt caching for Claude calls (5-minute TTL). Off until strict-ZDR caching is verified.
  OPENROUTER_PROMPT_CACHE: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  // Required whenever OPENROUTER_PROMPT_CACHE is on: cache-enabled calls are limited to the providers named
  // in prompt-cache.ts, and caching refuses to start without this. Off until the account's ZDR settings are confirmed.
  OPENROUTER_CACHE_PROVIDERS_ONLY: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  // Google sign-in is off until both are set.
  GOOGLE_CLIENT_ID: z.string().min(1).optional(),
  GOOGLE_CLIENT_SECRET: z.string().min(1).optional(),
  // Signs the short-lived OAuth flow cookie. Separate from JWT_ACCESS_SECRET; Google sign-in stays off unless
  // this is set, at least 32 characters, and different from JWT_ACCESS_SECRET.
  GOOGLE_OAUTH_FLOW_SECRET: z.string().min(1).optional(),
  // Must exactly match an "Authorized redirect URI" in Google Cloud.
  GOOGLE_REDIRECT_URI: z.string().url().default('http://localhost:4000/v1/auth/google/callback'),
  // Facebook and Instagram connection. Off until the app id, secret, login configuration and
  // encryption key are all set. The redirect URI must exactly match "Valid OAuth Redirect URIs"
  // in Facebook Login for Business, and points at this API's /v1/integrations/meta/callback.
  META_APP_ID: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(1).optional()),
  META_APP_SECRET: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(1).optional()),
  // Facebook Login for Business sends this configuration in place of a scope list.
  META_LOGIN_CONFIG_ID: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(1).optional()),
  META_GRAPH_API_VERSION: z.string().regex(/^v\d+\.\d+$/).default('v23.0'),
  META_OAUTH_REDIRECT_URI: z.string().url().default('http://localhost:4000/v1/integrations/meta/callback'),
  // Canva Connect. The feature stays off unless the client ID and secret are both set.
  CANVA_CLIENT_ID: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(1).optional()),
  CANVA_CLIENT_SECRET: z.preprocess((v) => (v === '' ? undefined : v), z.string().min(1).optional()),
  CANVA_REDIRECT_URI: z.string().url().default('http://localhost:4000/v1/integrations/canva/callback'),
  // Comma-separated hosts that exported Canva designs may be downloaded from. Empty means saving is refused until the
  // host is verified in a live export. Never guess this value.
  CANVA_EXPORT_DOWNLOAD_HOSTS: z.string().default(''),
  // 32 random bytes, base64. Encrypts Canva tokens. Kept apart from META_TOKEN_ENCRYPTION_KEY so either can rotate alone.
  CANVA_TOKEN_ENCRYPTION_KEY: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z
      .string()
      .refine((v) => Buffer.from(v, 'base64').length === 32, 'must be 32 bytes, base64 encoded')
      .optional(),
  ),
  // 32 random bytes, base64. Encrypts stored page tokens; rotating it disconnects every account.
  META_TOKEN_ENCRYPTION_KEY: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z
      .string()
      .refine((v) => Buffer.from(v, 'base64').length === 32, 'must be 32 bytes, base64 encoded')
      .optional(),
  ),
  // The scheduler that publishes due, approved posts to the connected accounts. Off by default
  // because it posts to real accounts; turn it on only where that is meant to happen.
  PUBLISHING_ENABLED: z
    .enum(['true', 'false'])
    .default('false')
    .transform((v) => v === 'true'),
  // Owner-uploaded images (ADR 0006): cloudinary://<api_key>:<api_secret>@<cloud_name>.
  // Without it, image upload is turned off.
  CLOUDINARY_URL: z.preprocess(
    (v) => (v === '' ? undefined : v),
    z.string().regex(/^cloudinary:\/\/[^:]+:[^@]+@[\w-]+$/).optional(),
  ),
});

export type Env = z.infer<typeof envSchema>;

export function parseEnv(source: NodeJS.ProcessEnv): Env {
  const result = envSchema.safeParse(source);
  if (!result.success) {
    const fields = result.error.issues.map((i) => i.path.join('.')).join(', ');
    throw new Error(`Invalid environment configuration: ${fields}`);
  }
  if (result.data.NODE_ENV === 'production' && !result.data.EMAIL_VERIFICATION_REQUIRED) {
    console.warn('EMAIL_VERIFICATION_REQUIRED is false in production: sign-ups are not email-verified');
  }
  return result.data;
}
