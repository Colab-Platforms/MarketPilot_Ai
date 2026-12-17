import { createServer, type IncomingMessage, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { LlmError } from './llm.port';
import { OpenRouterAdapter } from './openrouter.adapter';
import { toUsage, type OpenRouterUsage } from './openrouter-http';
import { TurnAccumulator, readSseChunks } from './openrouter-stream';

function streamOf(...parts: string[]): ReadableStream<Uint8Array> {
  const encoder = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      parts.forEach((part) => controller.enqueue(encoder.encode(part)));
      controller.close();
    },
  });
}

describe('toUsage', () => {
  it('reads cached, cache-write and reasoning tokens from the provider details', () => {
    const usage: OpenRouterUsage = {
      prompt_tokens: 10339,
      completion_tokens: 60,
      cost: 0.0123,
      prompt_tokens_details: { cached_tokens: 10318, cache_write_tokens: 0 },
      completion_tokens_details: { reasoning_tokens: 25 },
    };
    expect(toUsage('anthropic/claude-sonnet-5.5', usage)).toEqual({
      model: 'anthropic/claude-sonnet-5.5',
      promptTokens: 10339,
      completionTokens: 60,
      costUsd: 0.0123,
      cachedTokens: 10318,
      cacheWriteTokens: 0,
      reasoningTokens: 25,
    });
  });

  it('reports null for detail fields the gateway did not send, and keeps the existing fields', () => {
    expect(toUsage('m', { prompt_tokens: 5, completion_tokens: 2 })).toEqual({
      model: 'm',
      promptTokens: 5,
      completionTokens: 2,
      costUsd: null,
      cachedTokens: null,
      cacheWriteTokens: null,
      reasoningTokens: null,
    });
  });

  it('treats null, malformed and negative detail values as not reported', () => {
    const usage = {
      prompt_tokens: 5,
      completion_tokens: 2,
      prompt_tokens_details: { cached_tokens: -1, cache_write_tokens: Number.NaN },
      completion_tokens_details: { reasoning_tokens: 'many' },
    } as unknown as OpenRouterUsage;
    const parsed = toUsage('m', usage);
    expect(parsed.cachedTokens).toBeNull();
    expect(parsed.cacheWriteTokens).toBeNull();
    expect(parsed.reasoningTokens).toBeNull();
    expect(toUsage('m', { prompt_tokens_details: null, completion_tokens_details: null }).cachedTokens).toBeNull();
  });

  it('returns zero tokens and null details when the response has no usage object', () => {
    expect(toUsage('m', undefined)).toEqual({
      model: 'm',
      promptTokens: 0,
      completionTokens: 0,
      costUsd: null,
      cachedTokens: null,
      cacheWriteTokens: null,
      reasoningTokens: null,
    });
  });

  it('accepts a zero cache count, which is a real report, not a missing one', () => {
    expect(toUsage('m', { prompt_tokens_details: { cached_tokens: 0, cache_write_tokens: 0 } }).cachedTokens).toBe(0);
  });

  it('includes trimmed generationId when provided and ignores blank or whitespace values', () => {
    expect(toUsage('m', { prompt_tokens: 5, completion_tokens: 2 }, ' gen-123 ').generationId).toBe('gen-123');
    expect(toUsage('m', { prompt_tokens: 5, completion_tokens: 2 }, 'has space').generationId).toBeNull();
    expect(toUsage('m', { prompt_tokens: 5, completion_tokens: 2 }, null).generationId).toBeNull();
  });
});

describe('streamed usage', () => {
  it('carries cache and reasoning details from the final usage chunk into the turn', async () => {
    const chunks = readSseChunks(
      streamOf(
        'data: {"model":"anthropic/claude-sonnet-5.5","choices":[{"delta":{"content":"Hi"}}]}\n\n',
        'data: {"choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":10339,"completion_tokens":60,"cost":0.0123,' +
          '"prompt_tokens_details":{"cached_tokens":10318,"cache_write_tokens":0},"completion_tokens_details":{"reasoning_tokens":0}}}\n\n',
        'data: [DONE]\n\n',
      ),
    );
    const turn = new TurnAccumulator();
    for await (const chunk of chunks) turn.add(chunk);

    expect(turn.content).toBe('Hi');
    expect(toUsage(turn.model ?? 'unknown', turn.usage)).toMatchObject({
      promptTokens: 10339,
      completionTokens: 60,
      costUsd: 0.0123,
      cachedTokens: 10318,
      cacheWriteTokens: 0,
      reasoningTokens: 0,
    });
  });

  it('captures the streamed OpenRouter generation id when present', async () => {
    const turn = new TurnAccumulator();
    turn.add({ id: 'gen-stream-1', model: 'anthropic/claude-sonnet-5.5', choices: [{ delta: { content: 'ok' } }] });
    turn.add({
      id: 'gen-stream-1',
      choices: [{ delta: {}, finish_reason: 'stop' }],
      usage: { prompt_tokens: 7, completion_tokens: 3, cost: 0.0002 },
    });
    expect(turn.id).toBe('gen-stream-1');
    expect(toUsage(turn.model ?? 'unknown', turn.usage, turn.id)).toMatchObject({
      promptTokens: 7,
      completionTokens: 3,
      costUsd: 0.0002,
      generationId: 'gen-stream-1',
    });
  });

  it('preserves chunk id and partial usage before throwing on a stream error', () => {
    const turn = new TurnAccumulator();
    expect(() =>
      turn.add({
        id: 'gen-err-1',
        model: 'anthropic/claude-sonnet-5.5',
        usage: { prompt_tokens: 10, completion_tokens: 0, cost: 0.0001 },
        error: { message: 'upstream failed' },
      }),
    ).toThrow('upstream failed');
    expect(turn.id).toBe('gen-err-1');
    expect(turn.model).toBe('anthropic/claude-sonnet-5.5');
    expect(turn.usage).toEqual({ prompt_tokens: 10, completion_tokens: 0, cost: 0.0001 });
  });
});

describe('OpenRouterAdapter.converse', () => {
  let server: Server;
  let base: string;
  let lastBody: Record<string, unknown> | null = null;
  let sse = '';

  async function readBody(req: IncomingMessage): Promise<string> {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(chunk as Buffer);
    return Buffer.concat(chunks).toString('utf8');
  }

  beforeAll(async () => {
    server = createServer(async (req, res) => {
      lastBody = JSON.parse((await readBody(req)) || '{}') as Record<string, unknown>;
      res.statusCode = 200;
      res.setHeader('content-type', 'text/event-stream');
      res.end(sse);
    });
    await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
    base = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  });

  afterAll(() => {
    server.closeAllConnections();
    server.close();
  });

  const adapter = () => new OpenRouterAdapter({ apiKey: 'sk-test', baseUrl: base, strictPrivacy: true });
  const request = {
    task: 'copilot.turn',
    model: 'anthropic/claude-sonnet-5.5',
    messages: [
      { role: 'system' as const, content: 'You are the copilot.' },
      { role: 'user' as const, content: 'hello' },
    ],
    tools: [],
    maxOutputTokens: 2000,
  };

  it('sends the same request body as before this change', async () => {
    sse =
      'data: {"model":"anthropic/claude-sonnet-5.5","choices":[{"delta":{"content":"Hello"}}]}\n\n' +
      'data: {"choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":12,"completion_tokens":3,"cost":0.0001}}\n\n';
    await adapter().converse(request);
    expect(lastBody).toEqual({
      model: 'anthropic/claude-sonnet-5.5',
      messages: [
        { role: 'system', content: 'You are the copilot.' },
        { role: 'user', content: 'hello' },
      ],
      max_tokens: 2000,
      stream: true,
      provider: { zdr: true, data_collection: 'deny' },
      usage: { include: true },
    });
  });

  it('returns the cache and reasoning details the stream reports', async () => {
    sse =
      'data: {"id":"gen-sse-42","model":"anthropic/claude-sonnet-5.5","choices":[{"delta":{"content":"Hello"}}]}\n\n' +
      'data: {"id":"gen-sse-42","choices":[{"delta":{},"finish_reason":"stop"}],"usage":{"prompt_tokens":10339,"completion_tokens":60,"cost":0.0123,' +
      '"prompt_tokens_details":{"cached_tokens":10318,"cache_write_tokens":0},"completion_tokens_details":{"reasoning_tokens":7}}}\n\n';
    const result = await adapter().converse(request);
    expect(result.content).toBe('Hello');
    expect(result.usage).toMatchObject({
      promptTokens: 10339,
      completionTokens: 60,
      cachedTokens: 10318,
      cacheWriteTokens: 0,
      reasoningTokens: 7,
      generationId: 'gen-sse-42',
    });
  });

  it('attaches generationId and partial usage detail when a streamed turn errors', async () => {
    sse =
      'data: {"id":"gen-fail-99","model":"anthropic/claude-sonnet-5.5","choices":[{"delta":{"content":"Partial"}}]}\n\n' +
      'data: {"id":"gen-fail-99","error":{"message":"stream interrupted"},"usage":{"prompt_tokens":120,"completion_tokens":5,"cost":0.0004}}\n\n';
    const error = await adapter().converse(request).catch((e: unknown) => e);
    expect(error).toBeInstanceOf(LlmError);
    expect((error as LlmError).reason).toBe('upstream');
    expect((error as LlmError).detail).toMatchObject({
      generationId: 'gen-fail-99',
      usage: { promptTokens: 120, completionTokens: 5, costUsd: 0.0004, generationId: 'gen-fail-99' },
    });
  });
});
