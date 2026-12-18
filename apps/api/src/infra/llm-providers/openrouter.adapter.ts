import {
  LlmError,
  LlmPort,
  type ChatMessage,
  type ConverseRequest,
  type ConverseResult,
  type EmbedRequest,
  type EmbedResult,
  type LlmErrorDetail,
  type StructuredRequest,
  type StructuredResult,
} from './llm.port';
import {
  DEFAULT_TIMEOUT_MS,
  abortError,
  postToOpenRouter,
  privacyOf,
  sendToOpenRouter,
  toUsage,
  type OpenRouterSettings,
  type OpenRouterUsage as Usage,
} from './openrouter-http';
import { CACHE_PROVIDERS, prefixLongEnough, withSystemBreakpoint, type CacheableWireMessage } from './prompt-cache';
import { TurnAccumulator, readSseChunks } from './openrouter-stream';

export type { OpenRouterSettings } from './openrouter-http';

interface Annotation {
  type?: string;
  url_citation?: { url?: string };
}

function citedUrls(annotations: Annotation[] | undefined): string[] {
  const urls = (annotations ?? []).flatMap((a) =>
    a.type === 'url_citation' && typeof a.url_citation?.url === 'string' ? [a.url_citation.url] : [],
  );
  return [...new Set(urls)];
}

export class OpenRouterAdapter extends LlmPort {
  readonly available = true;

  constructor(private readonly settings: OpenRouterSettings) {
    super();
  }

  async generateStructured(request: StructuredRequest): Promise<StructuredResult> {
    const body = {
      model: request.model,
      messages: [
        { role: 'system', content: request.system },
        { role: 'user', content: userContent(request) },
      ],
      // No temperature: with require_parameters, any parameter an endpoint does not list
      // (newer Claude endpoints omit temperature) removes that endpoint from routing entirely.
      max_tokens: request.maxOutputTokens,
      response_format: {
        type: 'json_schema',
        json_schema: { name: request.schemaName, strict: true, schema: request.jsonSchema },
      },
      // Only providers that honour the schema, and (when strict) keep and train on nothing.
      provider: { require_parameters: true, ...this.privacy() },
      ...(request.webSearch && {
        plugins: [
          { id: 'web', engine: request.webSearch.engine ?? 'exa', max_results: request.webSearch.maxResults },
        ],
      }),
      usage: { include: true },
    };
    const json = (await this.post('/chat/completions', body, request.timeoutMs)) as {
      id?: string;
      model?: string;
      choices?: {
        message?: { content?: string | null; annotations?: Annotation[] };
        finish_reason?: string;
      }[];
      usage?: Usage;
    };

    const usage = toUsage(json.model ?? request.model, json.usage, json.id ?? null);
    const errorDetail: LlmErrorDetail = {
      model: usage.model,
      generationId: usage.generationId ?? null,
      ...(json.usage && { usage }),
    };
    const choice = json.choices?.[0];
    if (choice?.finish_reason === 'length') {
      const model = json.model ?? request.model;
      const promptTokens = json.usage?.prompt_tokens ?? 'unknown';
      const completionTokens = json.usage?.completion_tokens ?? 'unknown';
      throw new LlmError(
        'invalid_output',
        `The model ran out of output space before finishing (task=${request.task}, model=${model}, maxOutputTokens=${request.maxOutputTokens}, promptTokens=${promptTokens}, completionTokens=${completionTokens})`,
        errorDetail,
      );
    }
    const content = choice?.message?.content;
    if (!content) throw new LlmError('invalid_output', 'The model returned no content', errorDetail);

    return {
      data: parseJson(content, errorDetail),
      usage,
      sources: citedUrls(choice?.message?.annotations),
    };
  }

  async embed(request: EmbedRequest): Promise<EmbedResult> {
    const body = {
      model: request.model,
      input: request.inputs,
      dimensions: request.dimensions,
      encoding_format: 'float',
      provider: this.privacy(),
    };
    const json = (await this.post('/embeddings', body, request.timeoutMs)) as {
      id?: string;
      model?: string;
      data?: { embedding?: number[]; index?: number }[];
      usage?: Usage;
    };

    const usage = toUsage(json.model ?? request.model, json.usage, json.id ?? null);
    const rows = [...(json.data ?? [])].sort((a, b) => (a.index ?? 0) - (b.index ?? 0));
    const vectors = rows.map((row) => row.embedding);
    const valid =
      vectors.length === request.inputs.length &&
      vectors.every((v): v is number[] => Array.isArray(v) && v.length === request.dimensions);
    // A model that ignores `dimensions` would silently corrupt the index, so refuse it.
    if (!valid) {
      throw new LlmError('invalid_output', `Embeddings did not come back as ${request.dimensions} dimensions`, {
        model: usage.model,
        generationId: usage.generationId ?? null,
        ...(json.usage && { usage }),
      });
    }

    return { vectors: vectors as number[][], usage };
  }

  async converse(request: ConverseRequest): Promise<ConverseResult> {
    const cached = this.cachedMessages(request);
    // Fail closed: a cache-enabled request is never sent without the provider restriction in place.
    if (cached.cached && !this.settings.cacheProviders) {
      throw new LlmError('unavailable', 'Prompt caching needs the provider restriction, so this call was not sent');
    }
    const body = {
      model: request.model,
      messages: cached.messages,
      ...(request.tools.length > 0 && {
        tools: request.tools.map((tool) => ({
          type: 'function',
          function: { name: tool.name, description: tool.description, parameters: tool.parameters },
        })),
      }),
      max_tokens: request.maxOutputTokens,
      stream: true,
      // Only providers that support tool calling. A cache-enabled call is limited to the approved
      // providers in prompt-cache.ts; the privacy settings still apply to every call.
      provider: {
        ...(request.tools.length > 0 && { require_parameters: true }),
        ...this.privacy(),
        ...(cached.cached && { only: [...CACHE_PROVIDERS] }),
      },
      usage: { include: true },
    };
    const signal = withTimeout(request.signal, request.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const response = await this.send('/chat/completions', body, signal);
    if (!response.body) throw new LlmError('upstream', 'The model gateway returned an empty stream');

    const turn = new TurnAccumulator();
    const detailFromTurn = (): LlmErrorDetail => {
      const model = turn.model ?? request.model;
      const usage = turn.usage ? toUsage(model, turn.usage, turn.id) : undefined;
      return { model, generationId: usage?.generationId ?? turn.id, ...(usage && { usage }) };
    };
    try {
      for await (const chunk of readSseChunks(response.body)) {
        const text = turn.add(chunk);
        if (text) request.onText?.(text);
      }
    } catch (error) {
      const base = error instanceof LlmError ? error : abortError(error);
      const detail = detailFromTurn();
      throw new LlmError(base.reason, base.message, { ...detail, ...base.detail });
    }
    if (turn.finishReason === 'error') {
      throw new LlmError('upstream', 'The model failed mid-answer', detailFromTurn());
    }

    return {
      content: turn.content,
      toolCalls: turn.toolCalls(),
      finishReason: turn.finishReason,
      usage: toUsage(turn.model ?? request.model, turn.usage, turn.id),
    };
  }

  private privacy(): Record<string, unknown> {
    return privacyOf(this.settings);
  }

  // Off unless the flag is on, and then only for a request for exactly the configured reasoning model, and
  // only when the stable prefix (tools and system) is long enough for the provider to cache. Haiku, other
  // Anthropic models and non-Anthropic models are sent exactly as they were before caching existed.
  private cachedMessages(request: ConverseRequest): { messages: CacheableWireMessage[]; cached: boolean } {
    const wire = request.messages.map(toWireMessage) as unknown as CacheableWireMessage[];
    const cacheModel = this.settings.cacheModel;
    // The breakpoint is Anthropic's format, so a non-Anthropic model never gets one, even if configured as the reasoning model.
    const eligible = Boolean(cacheModel) && request.model === cacheModel && request.model.startsWith('anthropic/');
    if (!this.settings.promptCache || !eligible) return { messages: wire, cached: false };
    const system = wire[0]?.role === 'system' && typeof wire[0].content === 'string' ? wire[0].content : '';
    if (!prefixLongEnough(system, JSON.stringify(request.tools))) return { messages: wire, cached: false };
    return { messages: withSystemBreakpoint(wire), cached: true };
  }

  private post(path: string, body: unknown, timeoutMs?: number): Promise<unknown> {
    return postToOpenRouter(this.settings, path, body, timeoutMs);
  }

  private send(path: string, body: unknown, signal: AbortSignal): Promise<Response> {
    return sendToOpenRouter(this.settings, path, body, signal);
  }
}

function withTimeout(signal: AbortSignal | undefined, timeoutMs: number): AbortSignal {
  const timeout = AbortSignal.timeout(timeoutMs);
  return signal ? AbortSignal.any([signal, timeout]) : timeout;
}

function toWireMessage(message: ChatMessage): Record<string, unknown> {
  switch (message.role) {
    case 'assistant':
      return {
        role: 'assistant',
        content: message.content,
        ...(message.toolCalls?.length && {
          tool_calls: message.toolCalls.map((call) => ({
            id: call.id,
            type: 'function',
            function: { name: call.name, arguments: call.arguments },
          })),
        }),
      };
    case 'tool':
      return { role: 'tool', tool_call_id: message.toolCallId, content: message.content };
    default:
      return { role: message.role, content: message.content };
  }
}

function userContent({ user, imageUrls }: StructuredRequest): unknown {
  if (!imageUrls?.length) return user;
  return [{ type: 'text', text: user }, ...imageUrls.map((url) => ({ type: 'image_url', image_url: { url } }))];
}

function parseJson(content: string, detail?: LlmErrorDetail): unknown {
  const text = content.trim().replace(/^```(?:json)?\s*/i, '').replace(/\s*```$/, '');
  try {
    return JSON.parse(text);
  } catch {
    throw new LlmError('invalid_output', 'The model returned text that is not valid JSON', detail);
  }
}
