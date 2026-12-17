// Explicit prompt caching for Claude calls, as documented by OpenRouter: a `cache_control` breakpoint
// on a content block caches everything up to and including that block. We cache only the stable
// prefix (tools, then the system message). Messages after it are never marked.

// Claude Sonnet 5.5 and Haiku 5.5 document 512 tokens as the smallest prompt the provider will cache.
// Shorter prompts are simply not cached, so this check only avoids sending a breakpoint that cannot apply.
export const CACHE_MIN_TOKENS = 512;

// The two providers this phase allows cache-enabled calls to use. Slugs from OpenRouter's endpoint list.
export const CACHE_PROVIDERS = ['amazon-bedrock', 'google-vertex/global'] as const;

// No tokenizer is a dependency of this package, so the length is estimated from characters. The
// estimate must not overstate tokens: English averages about four characters per token, so dividing
// by a smaller number (the earlier three) overstated them by about a third and could pass a prefix that
// is really below the minimum. Dividing by six gives a lower bound for the text in our prompts (English,
// JSON tool schemas and Devanagari), so a prefix that passes holds at least the minimum. The cost of this
// choice is that some prefixes just above the minimum are not cached. The docs say a prompt below the
// minimum "will not be cached"; that it then carries no write charge is an assumption, not yet verified.
const MAX_CHARS_PER_TOKEN = 6;

export function prefixLongEnough(systemText: string, toolsJson: string): boolean {
  return (systemText.length + toolsJson.length) / MAX_CHARS_PER_TOKEN >= CACHE_MIN_TOKENS;
}

export interface CacheableWireMessage {
  role: string;
  content: unknown;
}

// Puts the breakpoint on the system message's text block. Returns the messages unchanged when there
// is no leading system message with plain text, so a request that doesn't fit the pattern is sent as before.
export function withSystemBreakpoint<T extends CacheableWireMessage>(messages: readonly T[]): T[] {
  const [first, ...rest] = messages;
  if (!first || first.role !== 'system' || typeof first.content !== 'string') return [...messages];
  const marked = {
    ...first,
    content: [{ type: 'text', text: first.content, cache_control: { type: 'ephemeral' } }],
  } as unknown as T;
  return [marked, ...rest];
}

// The only model caching may ever apply to. The configured reasoning model must equal it, so the
// approval lives in one place and the reasoning model still comes from its existing configuration.
export const APPROVED_CACHE_MODEL = 'anthropic/claude-sonnet-5.5';

export interface PromptCacheSettings {
  enabled: boolean;
  // The model that may receive a breakpoint, or null when caching does not apply.
  model: string | null;
  // The providers cache-enabled requests are restricted to, or null when no restriction applies.
  providers: readonly string[] | null;
}

// Decides the effective caching settings from configuration. Two rules fail closed:
// - caching on without the provider restriction is a configuration error, and the service refuses to start;
// - a reasoning model other than the approved one turns caching off, with a warning, and nothing is cached.
export function resolvePromptCacheSettings(input: {
  promptCache: boolean;
  providersOnly: boolean;
  reasoningModel: string | null | undefined;
  warn?: (message: string) => void;
}): PromptCacheSettings {
  const providers = input.providersOnly ? [...CACHE_PROVIDERS] : null;
  if (!input.promptCache) return { enabled: false, model: null, providers };
  if (!input.providersOnly) {
    throw new Error(
      'OPENROUTER_CACHE_PROVIDERS_ONLY must be true when OPENROUTER_PROMPT_CACHE is true: cached requests are restricted to the verified ZDR providers',
    );
  }
  if (input.reasoningModel !== APPROVED_CACHE_MODEL) {
    input.warn?.(
      `Prompt caching is off: it applies only to ${APPROVED_CACHE_MODEL}, and the reasoning model is ${input.reasoningModel ?? 'not set'}`,
    );
    return { enabled: false, model: null, providers };
  }
  return { enabled: true, model: APPROVED_CACHE_MODEL, providers };
}
