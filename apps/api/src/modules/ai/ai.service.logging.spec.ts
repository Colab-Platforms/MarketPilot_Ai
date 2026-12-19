import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { z } from 'zod';
import type { Env } from '@/config';
import {
  LlmError,
  type ConverseResult,
  type EmbedResult,
  type ImagePort,
  type LlmPort,
  type LlmUsage,
  type StructuredResult,
} from '@/infra/llm-providers';
import { AiService } from './ai.service';

const CONFIG = {
  OPENROUTER_MODEL_IMAGE: 'google/gemini-nano-banana-2.1',
  OPENROUTER_MODEL_EXTRACT: 'anthropic/claude-haiku-5.5',
  OPENROUTER_MODEL_EMBED: 'openai/text-embedding-3-large',
  OPENROUTER_MODEL_REASONING: 'anthropic/claude-sonnet-5.5',
  OPENROUTER_MODEL_FAST: 'anthropic/claude-haiku-5.5',
  OPENROUTER_MODEL_SEARCH: 'anthropic/claude-haiku-5.5',
  OPENROUTER_SEARCH_ENGINE: 'exa',
};

function makeService(overrides: Partial<LlmPort> = {}): AiService {
  const llm = {
    available: true,
    ...overrides,
  } as unknown as LlmPort;
  const config = new ConfigService(CONFIG) as unknown as ConfigService<Env, true>;
  return new AiService(llm, {} as unknown as ImagePort, config);
}

function serviceReturning(usage: LlmUsage): AiService {
  return makeService({
    converse: async (): Promise<ConverseResult> => ({ content: 'ok', toolCalls: [], finishReason: 'stop', usage }),
  });
}

function loggedLines(spy: jest.SpyInstance, prefix: string): string[] {
  return spy.mock.calls.map((args: unknown[]) => String(args[0])).filter((text) => text.startsWith(`${prefix} `));
}

function loggedLine(spy: jest.SpyInstance, prefix = 'copilot.turn'): string {
  const calls = spy.mock.calls.map((args: unknown[]) => String(args[0]));
  const line = calls.find((text) => text.startsWith(`${prefix} `));
  if (!line) throw new Error(`no ${prefix} log line in: ${calls.join(' | ')}`);
  return line;
}

describe('AiService usage logging', () => {
  let log: jest.SpyInstance;
  let warn: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
  });

  afterEach(() => {
    log.mockRestore();
    warn.mockRestore();
  });

  it('logs cached, cache-write, reasoning tokens, and generation id when reported', async () => {
    const service = serviceReturning({
      model: 'anthropic/claude-sonnet-5.5',
      promptTokens: 100,
      completionTokens: 20,
      costUsd: 0.00123,
      cachedTokens: 80,
      cacheWriteTokens: 0,
      reasoningTokens: 5,
      generationId: 'gen-abc-123',
    });
    await service.converse('copilot.turn', {
      runId: 'run-42',
      messages: [{ role: 'user', content: 'CONFIDENTIAL_PROMPT_TEXT' }],
      tools: [],
    });

    const line = loggedLine(log, 'copilot.turn');
    expect(line).toContain('run=run-42');
    expect(line).toContain('model=anthropic/claude-sonnet-5.5');
    expect(line).toContain('tokens=100+20 cost=$0.00123 gen=gen-abc-123');
    expect(line.endsWith('cached=80 cache_write=0 reasoning=5')).toBe(true);
    expect(line).not.toContain('CONFIDENTIAL_PROMPT_TEXT');
  });

  it('marks optional fields as n/a and omits run id when called outside a run', async () => {
    const service = serviceReturning({
      model: 'anthropic/claude-sonnet-5.5',
      promptTokens: 7,
      completionTokens: 3,
      costUsd: null,
    });
    await service.converse('copilot.turn', { messages: [{ role: 'user', content: 'hi' }], tools: [] });

    const line = loggedLine(log, 'copilot.turn');
    expect(line).not.toContain('run=');
    expect(line).toContain('tokens=7+3 cost=n/a gen=n/a');
    expect(line.endsWith('cached=n/a cache_write=n/a reasoning=n/a')).toBe(true);
  });

  it('logs structured calls with runId and generationId and never logs prompt text', async () => {
    const service = makeService({
      generateStructured: async (): Promise<StructuredResult> => ({
        data: { verdict: 'allow' },
        sources: [],
        usage: {
          model: 'anthropic/claude-haiku-5.5',
          promptTokens: 210,
          completionTokens: 18,
          costUsd: 0.00025,
          generationId: 'gen-screen-9',
        },
      }),
    });

    await service.structured('copilot.screen', {
      runId: 'run-screen-1',
      system: 'SECRET_SYSTEM_PROMPT',
      user: 'SECRET_USER_MESSAGE',
      schemaName: 'screen',
      jsonSchema: { type: 'object' },
      schema: z.object({ verdict: z.string() }),
      maxOutputTokens: 200,
    });

    const line = loggedLine(log, 'copilot.screen');
    expect(line).toContain('copilot.screen run=run-screen-1 model=anthropic/claude-haiku-5.5');
    expect(line).toContain('tokens=210+18 cost=$0.00025 gen=gen-screen-9');
    expect(line).not.toContain('SECRET_SYSTEM_PROMPT');
    expect(line).not.toContain('SECRET_USER_MESSAGE');
  });

  it('logs embed.text usage with and without runId and handles missing cost/generationId', async () => {
    const service = makeService({
      embed: async (): Promise<EmbedResult> => ({
        vectors: [[0.1, 0.2]],
        usage: {
          model: 'openai/text-embedding-3-large',
          promptTokens: 14,
          completionTokens: 0,
          costUsd: null,
          generationId: null,
        },
      }),
    });

    await service.embed(['PRIVATE_EMBEDDING_INPUT'], { runId: 'run-emb-1' });
    await service.embed(['ANOTHER_PRIVATE_INPUT']);

    const lines = loggedLines(log, 'embed.text');
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain('embed.text run=run-emb-1 model=openai/text-embedding-3-large');
    expect(lines[0]).toContain('tokens=14+0 cost=n/a gen=n/a');
    expect(lines[0]).not.toContain('PRIVATE_EMBEDDING_INPUT');
    expect(lines[1]).not.toContain('run=');
    expect(lines[1]).not.toContain('ANOTHER_PRIVATE_INPUT');
  });

  it('logs failed and timed-out calls safely without inventing $0 cost', async () => {
    const service = makeService({
      converse: async () => {
        throw new LlmError('timeout', 'The model took too long to answer');
      },
      generateStructured: async () => {
        throw new LlmError('invalid_output', 'Model leaked SECRET_USER_INPUT', {
          generationId: 'gen-partial-7',
          usage: {
            model: 'anthropic/claude-haiku-5.5',
            promptTokens: 90,
            completionTokens: 12,
            costUsd: 0.00011,
            generationId: 'gen-partial-7',
          },
        });
      },
      embed: async () => {
        throw new LlmError('rate_limited', 'Rate limit hit for SECRET_QUERY');
      },
    });

    await expect(
      service.converse('copilot.turn', {
        runId: 'run-timeout-1',
        messages: [{ role: 'user', content: 'TOP_SECRET_PROMPT' }],
        tools: [],
      }),
    ).rejects.toThrow(LlmError);

    await expect(
      service.structured('copilot.suggest', {
        runId: 'run-partial-1',
        system: 'SYS',
        user: 'USR',
        schemaName: 'suggest',
        jsonSchema: { type: 'object' },
        schema: z.object({ suggestions: z.array(z.string()) }),
        maxOutputTokens: 200,
      }),
    ).rejects.toThrow(LlmError);

    await expect(service.embed(['EMBED_SECRET'], { runId: 'run-rl-1' })).rejects.toThrow(LlmError);

    const warnCalls = warn.mock.calls.map((args: unknown[]) => String(args[0]));
    expect(warnCalls).toHaveLength(3);

    expect(warnCalls[0]).toContain('copilot.turn run=run-timeout-1 model=anthropic/claude-sonnet-5.5');
    expect(warnCalls[0]).toContain('failed=timeout tokens=n/a cost=n/a gen=n/a');
    expect(warnCalls[0]).not.toContain('cost=$0');
    expect(warnCalls[0]).not.toContain('TOP_SECRET_PROMPT');

    expect(warnCalls[1]).toContain('copilot.suggest run=run-partial-1 model=anthropic/claude-haiku-5.5');
    expect(warnCalls[1]).toContain('failed=invalid_output tokens=90+12 cost=$0.00011 gen=gen-partial-7');
    expect(warnCalls[1]).not.toContain('SECRET_USER_INPUT');

    expect(warnCalls[2]).toContain('embed.text run=run-rl-1 model=openai/text-embedding-3-large');
    expect(warnCalls[2]).toContain('failed=rate_limited tokens=n/a cost=n/a gen=n/a');
    expect(warnCalls[2]).not.toContain('SECRET_QUERY');
    expect(warnCalls[2]).not.toContain('EMBED_SECRET');
  });

  it('logs a structured schema mismatch once via warn with usage and generationId', async () => {
    const service = makeService({
      generateStructured: async (): Promise<StructuredResult> => ({
        data: { wrong: 'shape' },
        sources: [],
        usage: {
          model: 'anthropic/claude-haiku-5.5',
          promptTokens: 80,
          completionTokens: 15,
          costUsd: 0.00019,
          generationId: 'gen-bad-schema',
        },
      }),
    });

    await expect(
      service.structured('copilot.screen', {
        runId: 'run-schema-1',
        system: 'SYS',
        user: 'PRIVATE_QUESTION',
        schemaName: 'screen',
        jsonSchema: { type: 'object' },
        schema: z.object({ verdict: z.literal('allow') }),
        maxOutputTokens: 200,
      }),
    ).rejects.toMatchObject({ reason: 'invalid_output' });

    expect(loggedLines(log, 'copilot.screen')).toHaveLength(0);
    const failedLine = loggedLine(warn, 'copilot.screen');
    expect(failedLine).toContain('run=run-schema-1');
    expect(failedLine).toContain('failed=invalid_output tokens=80+15 cost=$0.00019 gen=gen-bad-schema');
    expect(failedLine).not.toContain('PRIVATE_QUESTION');
  });

  it('selects OPENROUTER_MODEL_FAST when route is fast and OPENROUTER_MODEL_REASONING when reasoning or omitted', async () => {
    const models: string[] = [];
    const llm = {
      available: true,
      converse: async (req: { model: string }): Promise<ConverseResult> => {
        models.push(req.model);
        return {
          content: 'ok',
          toolCalls: [],
          finishReason: 'stop',
          usage: { model: req.model, promptTokens: 10, completionTokens: 2, costUsd: 0.0001 },
        };
      },
    } as unknown as LlmPort;
    const config = new ConfigService({ ...CONFIG, COPILOT_HYBRID_ROUTING: true }) as unknown as ConfigService<Env, true>;
    const service = new AiService(llm, {} as unknown as ImagePort, config);

    expect(service.copilotHybridRouting).toBe(true);
    await service.converse('copilot.turn', { messages: [{ role: 'user', content: 'hi' }], tools: [], route: 'fast' });
    await service.converse('copilot.turn', { messages: [{ role: 'user', content: 'hi' }], tools: [], route: 'reasoning' });
    await service.converse('copilot.turn', { messages: [{ role: 'user', content: 'hi' }], tools: [] });

    expect(models).toEqual([
      'anthropic/claude-haiku-5.5',
      'anthropic/claude-sonnet-5.5',
      'anthropic/claude-sonnet-5.5',
    ]);
  });

  it('notifies onRunUsage listeners strictly for matching runIds and cleans up on unsubscribe', async () => {
    const service = makeService({
      embed: async (): Promise<EmbedResult> => ({
        vectors: [[0.1]],
        usage: { model: 'openai/text-embedding-3-large', promptTokens: 12, completionTokens: 0, costUsd: 0.00001 },
      }),
      converse: async (): Promise<ConverseResult> => ({
        content: 'ok',
        toolCalls: [],
        finishReason: 'stop',
        usage: { model: 'anthropic/claude-haiku-5.5', promptTokens: 50, completionTokens: 10, costUsd: 0.00009 },
      }),
    });
    const received: Array<{ task: string; model: string }> = [];
    const unsubscribe = service.onRunUsage('run-target', (task, usage) => {
      received.push({ task, model: usage.model });
    });

    await service.embed(['one'], { runId: 'run-other' });
    await service.embed(['two'], { runId: 'run-target' });
    await service.converse('copilot.turn', { runId: 'run-target', messages: [{ role: 'user', content: 'hi' }], tools: [] });
    unsubscribe();
    await service.converse('copilot.turn', { runId: 'run-target', messages: [{ role: 'user', content: 'hi' }], tools: [] });

    expect(received).toEqual([
      { task: 'embed.text', model: 'openai/text-embedding-3-large' },
      { task: 'copilot.turn', model: 'anthropic/claude-haiku-5.5' },
    ]);
  });
});
