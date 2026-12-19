import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { parseEnv } from '@/config/env';
import { LlmError, type ChatMessage, type ConverseRequest } from './llm.port';
import { OpenRouterAdapter } from './openrouter.adapter';
import type { OpenRouterSettings } from './openrouter-http';
import { toUsage, type OpenRouterUsage } from './openrouter-http';
import {
  APPROVED_CACHE_MODEL,
  CACHE_MIN_TOKENS,
  CACHE_PROVIDERS,
  prefixLongEnough,
  resolvePromptCacheSettings,
  withSystemBreakpoint,
} from './prompt-cache';

// A system prompt comfortably above the 512-token minimum, using the same stable text on every call.
const LONG_SYSTEM = `You are the copilot. ${'Stable business rules and facts. '.repeat(120)}`;
const SHORT_SYSTEM = 'You are the copilot.';
const TOOLS = [
  {
    name: 'brain.search',
    description: 'Search the Business Brain.',
    parameters: { type: 'object', properties: { query: { type: 'string' } }, required: ['query'] },
  },
];

const OK_STREAM =
  'data: {"model":"anthropic/claude-sonnet-5.5","choices":[{"delta":{"content":"Hello"}}]}\n\n' +
  'data: {"choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":12,"completion_tokens":3,"cost":0.0001}}\n\n';

interface Captured {
  body: Record<string, unknown>;
  headers: IncomingMessage['headers'];
}

describe('explicit prompt caching', () => {
  let server: Server;
  let base: string;
  let captured: Captured[] = [];
  let status = 200;
  let errorBody: string | null = null;

  async function readBody(req: IncomingMessage): Promise<string> {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString('utf8');
  }

  beforeAll(async () => {
    server = createServer(async (req, res) => {
      const body = JSON.parse((await readBody(req)) || '{}') as Record<string, unknown>;
      captured.push({ body, headers: req.headers });
      res.statusCode = status;
      if (status !== 200) {
        res.setHeader('content-type', 'application/json');
        res.end(errorBody ?? JSON.stringify({ error: { message: 'No provider meets the privacy and format requirements' } }));
        return;
      }
      res.setHeader('content-type', 'text/event-stream');
      res.end(OK_STREAM);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  beforeEach(() => {
    captured = [];
    status = 200;
    errorBody = null;
  });

  const SONNET = 'anthropic/claude-sonnet-5.5';
  const HAIKU = 'anthropic/claude-haiku-5.5';

  const settings = (overrides: Partial<OpenRouterSettings> = {}): OpenRouterSettings => ({
    apiKey: 'sk-test',
    baseUrl: base,
    strictPrivacy: true,
    promptCache: false,
    cacheModel: SONNET,
    cacheProviders: [...CACHE_PROVIDERS],
    ...overrides,
  });

  const request = (system: string, extra: Partial<ConverseRequest> = {}): ConverseRequest => ({
    task: 'copilot.turn',
    model: 'anthropic/claude-sonnet-5.5',
    messages: [
      { role: 'system', content: system },
      { role: 'user', content: 'When are you open?' },
    ],
    tools: TOOLS,
    maxOutputTokens: 2000,
    ...extra,
  });

  const lastBody = () => captured[captured.length - 1]!.body;

  it('leaves the request body exactly as before when the flag is off, even for a long prefix', async () => {
    await new OpenRouterAdapter(settings({ promptCache: false })).converse(request(LONG_SYSTEM));
    expect(lastBody()).toEqual({
      model: 'anthropic/claude-sonnet-5.5',
      messages: [
        { role: 'system', content: LONG_SYSTEM },
        { role: 'user', content: 'When are you open?' },
      ],
      tools: [{ type: 'function', function: TOOLS[0] }],
      max_tokens: 2000,
      stream: true,
      provider: { require_parameters: true, zdr: true, data_collection: 'deny' },
      usage: { include: true },
    });
  });

  it('marks the system prompt with an ephemeral breakpoint and leaves the text and tools unchanged when on', async () => {
    await new OpenRouterAdapter(settings({ promptCache: true })).converse(request(LONG_SYSTEM));
    const messages = lastBody().messages as ChatMessage[];
    expect(messages[0]).toEqual({
      role: 'system',
      content: [{ type: 'text', text: LONG_SYSTEM, cache_control: { type: 'ephemeral' } }],
    });
    expect(messages[1]).toEqual({ role: 'user', content: 'When are you open?' });
    expect(lastBody().tools).toEqual([{ type: 'function', function: TOOLS[0] }]);
  });

  it('does not mark a prefix below the minimum, and sends the same body as when the flag is off', async () => {
    await new OpenRouterAdapter(settings({ promptCache: true })).converse(request(SHORT_SYSTEM, { tools: [] }));
    const withFlagOn = lastBody();
    await new OpenRouterAdapter(settings({ promptCache: false })).converse(request(SHORT_SYSTEM, { tools: [] }));
    expect(withFlagOn).toEqual(lastBody());
    expect(JSON.stringify(withFlagOn)).not.toContain('cache_control');
  });

  it('gives the configured reasoning model a breakpoint when caching is enabled', async () => {
    await new OpenRouterAdapter(settings({ promptCache: true, cacheModel: SONNET })).converse(request(LONG_SYSTEM, { model: SONNET }));
    expect(JSON.stringify(lastBody())).toContain('"cache_control":{"type":"ephemeral"}');
  });

  it('never gives Haiku a breakpoint, even with the flag on, a long prefix and a configured reasoning model', async () => {
    await new OpenRouterAdapter(settings({ promptCache: true, cacheModel: SONNET, cacheProviders: [...CACHE_PROVIDERS] })).converse(
      request(LONG_SYSTEM, { model: HAIKU }),
    );
    expect(JSON.stringify(lastBody())).not.toContain('cache_control');
    expect(lastBody().provider).not.toHaveProperty('only');
    expect(lastBody().messages).toEqual([
      { role: 'system', content: LONG_SYSTEM },
      { role: 'user', content: 'When are you open?' },
    ]);
  });

  it('never gives another Anthropic model a breakpoint', async () => {
    await new OpenRouterAdapter(settings({ promptCache: true, cacheModel: SONNET })).converse(
      request(LONG_SYSTEM, { model: 'anthropic/claude-opus-5-5' }),
    );
    expect(JSON.stringify(lastBody())).not.toContain('cache_control');
  });

  it('never gives a breakpoint when no reasoning model is configured', async () => {
    await new OpenRouterAdapter(settings({ promptCache: true, cacheModel: null })).converse(request(LONG_SYSTEM, { model: SONNET }));
    expect(JSON.stringify(lastBody())).not.toContain('cache_control');
  });

  it('never gives a breakpoint to a non-Anthropic model, even when it is configured as the reasoning model', async () => {
    const other = 'openai/gpt-example';
    await new OpenRouterAdapter(settings({ promptCache: true, cacheModel: other, cacheProviders: [...CACHE_PROVIDERS] })).converse(
      request(LONG_SYSTEM, { model: other }),
    );
    expect(JSON.stringify(lastBody())).not.toContain('cache_control');
    expect(lastBody().provider).not.toHaveProperty('only');
  });

  it('sends the original body when caching is disabled, whatever the model', async () => {
    await new OpenRouterAdapter(settings({ promptCache: false, cacheModel: SONNET, cacheProviders: [...CACHE_PROVIDERS] })).converse(
      request(LONG_SYSTEM, { model: SONNET }),
    );
    expect(lastBody()).toEqual({
      model: SONNET,
      messages: [
        { role: 'system', content: LONG_SYSTEM },
        { role: 'user', content: 'When are you open?' },
      ],
      tools: [{ type: 'function', function: TOOLS[0] }],
      max_tokens: 2000,
      stream: true,
      provider: { require_parameters: true, zdr: true, data_collection: 'deny' },
      usage: { include: true },
    });
  });

  it('applies the provider restriction only when an eligible Sonnet breakpoint is added', async () => {
    await new OpenRouterAdapter(settings({ promptCache: true, cacheModel: SONNET, cacheProviders: [...CACHE_PROVIDERS] })).converse(
      request(LONG_SYSTEM, { model: SONNET }),
    );
    expect(lastBody().provider).toHaveProperty('only', [...CACHE_PROVIDERS]);
    await new OpenRouterAdapter(settings({ promptCache: true, cacheModel: SONNET, cacheProviders: [...CACHE_PROVIDERS] })).converse(
      request(SHORT_SYSTEM, { model: SONNET, tools: [] }),
    );
    expect(lastBody().provider).not.toHaveProperty('only');
    await new OpenRouterAdapter(settings({ promptCache: true, cacheModel: SONNET, cacheProviders: [...CACHE_PROVIDERS] })).converse(
      request(LONG_SYSTEM, { model: HAIKU }),
    );
    expect(lastBody().provider).not.toHaveProperty('only');
  });

  it('never marks a non-Claude model, even with the flag on and a long prefix', async () => {
    await new OpenRouterAdapter(settings({ promptCache: true, cacheProviders: [...CACHE_PROVIDERS] })).converse(
      request(LONG_SYSTEM, { model: 'openai/gpt-example' }),
    );
    expect(JSON.stringify(lastBody())).not.toContain('cache_control');
    expect(lastBody().provider).not.toHaveProperty('only');
    expect(lastBody().messages).toEqual([
      { role: 'system', content: LONG_SYSTEM },
      { role: 'user', content: 'When are you open?' },
    ]);
  });

  it('does not mark a 2,000-character system prompt without tools, which is below the minimum', async () => {
    const borderline = `You are the copilot. ${'Stable business rule. '.repeat(90)}`.slice(0, 2000);
    await new OpenRouterAdapter(settings({ promptCache: true })).converse(request(borderline, { tools: [] }));
    expect(JSON.stringify(lastBody())).not.toContain('cache_control');
  });

  it('keeps the stable prefix identical between two calls in the same run, so the second call can reuse it', async () => {
    const adapter = new OpenRouterAdapter(settings({ promptCache: true }));
    await adapter.converse(request(LONG_SYSTEM));
    const first = lastBody();
    const second = request(LONG_SYSTEM, {
      messages: [
        { role: 'system', content: LONG_SYSTEM },
        { role: 'user', content: 'When are you open?' },
        { role: 'assistant', content: '', toolCalls: [{ id: 'c1', name: 'brain.search', arguments: '{"query":"hours"}' }] },
        { role: 'tool', toolCallId: 'c1', content: '10 to 8' },
      ],
    });
    await adapter.converse(second);
    const later = lastBody();
    expect(later.tools).toEqual(first.tools);
    expect((later.messages as unknown[])[0]).toEqual((first.messages as unknown[])[0]);
  });

  it('restricts cache-enabled calls to the named providers and keeps the privacy and parameter settings', async () => {
    await new OpenRouterAdapter(settings({ promptCache: true, cacheProviders: [...CACHE_PROVIDERS] })).converse(request(LONG_SYSTEM));
    expect(lastBody().provider).toEqual({
      require_parameters: true,
      zdr: true,
      data_collection: 'deny',
      only: ['amazon-bedrock', 'google-vertex/global'],
    });
  });

  it('does not restrict providers when the call is not cache-enabled', async () => {
    await new OpenRouterAdapter(settings({ promptCache: true, cacheProviders: [...CACHE_PROVIDERS] })).converse(
      request(SHORT_SYSTEM, { tools: [] }),
    );
    expect(lastBody().provider).not.toHaveProperty('only');
  });

  it('keeps strict privacy on every request, with caching on or off', async () => {
    for (const promptCache of [false, true]) {
      await new OpenRouterAdapter(settings({ promptCache, cacheProviders: [...CACHE_PROVIDERS] })).converse(request(LONG_SYSTEM));
      expect(lastBody().provider).toMatchObject({ zdr: true, data_collection: 'deny' });
    }
  });

  it('sends no response-caching option or cache header', async () => {
    await new OpenRouterAdapter(settings({ promptCache: true })).converse(request(LONG_SYSTEM));
    const serialised = JSON.stringify(lastBody());
    expect(serialised).not.toMatch(/response_cache|X-Cache|"cache":/i);
    expect(Object.keys(captured[captured.length - 1]!.headers)).not.toEqual(expect.arrayContaining(['x-cache', 'x-response-cache']));
  });

  it('fails closed when no eligible provider exists, and never retries with a looser privacy setting', async () => {
    status = 404;
    const adapter = new OpenRouterAdapter(settings({ promptCache: true, cacheProviders: [...CACHE_PROVIDERS] }));
    await expect(adapter.converse(request(LONG_SYSTEM))).rejects.toBeInstanceOf(LlmError);
    expect(captured).toHaveLength(1);
    expect(captured[0]!.body.provider).toMatchObject({ zdr: true, data_collection: 'deny' });
  });

  it('reads cache reads and writes separately, and does not add them to prompt tokens twice', () => {
    const usage: OpenRouterUsage = {
      prompt_tokens: 7000,
      completion_tokens: 480,
      cost: 0.0035,
      prompt_tokens_details: { cached_tokens: 5200, cache_write_tokens: 0 },
    };
    expect(toUsage('anthropic/claude-sonnet-5.5', usage)).toMatchObject({
      promptTokens: 7000,
      completionTokens: 480,
      costUsd: 0.0035,
      cachedTokens: 5200,
      cacheWriteTokens: 0,
    });
  });

  it('reports a cache write when the provider wrote the prefix', () => {
    const usage: OpenRouterUsage = {
      prompt_tokens: 7000,
      completion_tokens: 480,
      prompt_tokens_details: { cached_tokens: 0, cache_write_tokens: 5200 },
    };
    expect(toUsage('anthropic/claude-sonnet-5.5', usage)).toMatchObject({ cachedTokens: 0, cacheWriteTokens: 5200 });
  });

  it('keeps missing cache fields as unavailable, not as zero', () => {
    expect(toUsage('anthropic/claude-sonnet-5.5', { prompt_tokens: 100, completion_tokens: 10 })).toMatchObject({
      cachedTokens: null,
      cacheWriteTokens: null,
      reasoningTokens: null,
    });
    expect(
      toUsage('anthropic/claude-sonnet-5.5', { prompt_tokens: 100, completion_tokens: 10, prompt_tokens_details: { cached_tokens: 'n/a' } as never }),
    ).toMatchObject({ cachedTokens: null });
  });
});

describe('fail-closed caching safeguards', () => {
  const SONNET = 'anthropic/claude-sonnet-5.5';

  describe('resolvePromptCacheSettings', () => {
    it('refuses to enable caching without the provider restriction', () => {
      expect(() =>
        resolvePromptCacheSettings({ promptCache: true, providersOnly: false, reasoningModel: SONNET }),
      ).toThrow('OPENROUTER_CACHE_PROVIDERS_ONLY must be true');
    });

    it('enables caching for the approved Sonnet model, restricted to the approved providers', () => {
      expect(resolvePromptCacheSettings({ promptCache: true, providersOnly: true, reasoningModel: SONNET })).toEqual({
        enabled: true,
        model: SONNET,
        providers: [...CACHE_PROVIDERS],
      });
    });

    it('turns caching off for Haiku, with a warning, and never applies it', () => {
      const warn = jest.fn();
      expect(
        resolvePromptCacheSettings({ promptCache: true, providersOnly: true, reasoningModel: 'anthropic/claude-haiku-5.5', warn }),
      ).toEqual({ enabled: false, model: null, providers: [...CACHE_PROVIDERS] });
      expect(warn).toHaveBeenCalledWith(expect.stringContaining(APPROVED_CACHE_MODEL));
    });

    it('turns caching off for Opus', () => {
      expect(
        resolvePromptCacheSettings({ promptCache: true, providersOnly: true, reasoningModel: 'anthropic/claude-opus-5-5' }).enabled,
      ).toBe(false);
    });

    it('turns caching off for a missing, empty or invalid model', () => {
      for (const reasoningModel of [undefined, null, '', 'not a model']) {
        expect(resolvePromptCacheSettings({ promptCache: true, providersOnly: true, reasoningModel })).toMatchObject({
          enabled: false,
          model: null,
        });
      }
    });

    it('keeps caching off, with the original settings, when the flag is off', () => {
      expect(resolvePromptCacheSettings({ promptCache: false, providersOnly: false, reasoningModel: SONNET })).toEqual({
        enabled: false,
        model: null,
        providers: null,
      });
    });
  });

  describe('adapter', () => {
    let server: Server;
    let base: string;
    let requests = 0;

    beforeAll(async () => {
      server = createServer(async (req, res) => {
        requests += 1;
        for await (const _chunk of req) void _chunk;
        res.statusCode = 404;
        res.setHeader('content-type', 'application/json');
        res.end(JSON.stringify({ error: { message: 'No provider meets the privacy and format requirements' } }));
      });
      await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
      base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
    });

    afterAll(() => {
      server.closeAllConnections();
      server.close();
    });

    beforeEach(() => {
      requests = 0;
    });

    const request = (): ConverseRequest => ({
      task: 'copilot.turn',
      model: SONNET,
      messages: [
        { role: 'system', content: `You are the copilot. ${'Stable business rule. '.repeat(220)}` },
        { role: 'user', content: 'When are you open?' },
      ],
      tools: [],
      maxOutputTokens: 2000,
    });

    it('does not send a cache-enabled call when the provider restriction is missing', async () => {
      const adapter = new OpenRouterAdapter({
        apiKey: 'sk-test',
        baseUrl: base,
        strictPrivacy: true,
        promptCache: true,
        cacheModel: SONNET,
        cacheProviders: null,
      });
      await expect(adapter.converse(request())).rejects.toBeInstanceOf(LlmError);
      expect(requests).toBe(0);
    });

    it('never retries a refused cache-enabled call through another provider or privacy setting', async () => {
      const adapter = new OpenRouterAdapter({
        apiKey: 'sk-test',
        baseUrl: base,
        strictPrivacy: true,
        promptCache: true,
        cacheModel: SONNET,
        cacheProviders: [...CACHE_PROVIDERS],
      });
      await expect(adapter.converse(request())).rejects.toBeInstanceOf(LlmError);
      expect(requests).toBe(1);
    });
  });
});

describe('caching flags', () => {
  const minEnv = {
    WEB_ORIGIN: 'http://localhost:3000',
    DATABASE_URL: 'postgresql://user:test@localhost:5432/db',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    JWT_REFRESH_SECRET: 'b'.repeat(32),
  };

  it('defaults both caching flags to off, and turns them on only when set to true', () => {
    const defaults = parseEnv(minEnv);
    expect(defaults.OPENROUTER_PROMPT_CACHE).toBe(false);
    expect(defaults.OPENROUTER_CACHE_PROVIDERS_ONLY).toBe(false);
    const on = parseEnv({ ...minEnv, OPENROUTER_PROMPT_CACHE: 'true', OPENROUTER_CACHE_PROVIDERS_ONLY: 'true' });
    expect(on.OPENROUTER_PROMPT_CACHE).toBe(true);
    expect(on.OPENROUTER_CACHE_PROVIDERS_ONLY).toBe(true);
  });
});

describe('prefix rules', () => {
  it('counts the system text and the tools together against the minimum', () => {
    expect(prefixLongEnough('x'.repeat(CACHE_MIN_TOKENS * 6), '')).toBe(true);
    expect(prefixLongEnough('x'.repeat(CACHE_MIN_TOKENS * 6 - 1), '')).toBe(false);
    expect(prefixLongEnough('x'.repeat(2000), 'y'.repeat(1100))).toBe(true);
    expect(prefixLongEnough('x'.repeat(2000), 'y'.repeat(1000))).toBe(false);
  });

  it('treats the exact threshold as long enough and one character short as not', () => {
    expect(prefixLongEnough('a'.repeat(3072), '')).toBe(true);
    expect(prefixLongEnough('a'.repeat(3071), '')).toBe(false);
  });

  it('does not pass a 1,600-character English prompt, which is only about 400 tokens', () => {
    // The earlier divisor of three counted this as 533 tokens and would have marked it.
    const english = 'The owner sells Ayurvedic juices and wants clear answers about delivery and prices. '.repeat(20);
    expect(english.length).toBeGreaterThanOrEqual(1600);
    expect(prefixLongEnough(english.slice(0, 1600), '')).toBe(false);
  });

  it('passes a Devanagari prefix at the same character length, which tokenises into more tokens', () => {
    const hindi = 'हमारे उत्पाद प्राकृतिक हैं और रोज़ाना ताज़ा बनते हैं। '.repeat(60);
    expect(prefixLongEnough(hindi.slice(0, 3072), '')).toBe(true);
  });

  it('leaves messages unchanged when the first message is not a plain system message', () => {
    const user = [{ role: 'user', content: 'hi' }];
    expect(withSystemBreakpoint(user)).toEqual(user);
    const structured = [{ role: 'system', content: [{ type: 'text', text: 'already a block' }] }];
    expect(withSystemBreakpoint(structured)).toEqual(structured);
  });
});
