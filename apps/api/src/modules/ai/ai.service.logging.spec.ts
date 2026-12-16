import { Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import type { Env } from '@/config';
import type { ConverseResult, ImagePort, LlmPort, LlmUsage } from '@/infra/llm-providers';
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

function serviceReturning(usage: LlmUsage): AiService {
  const llm = {
    available: true,
    converse: async (): Promise<ConverseResult> => ({ content: 'ok', toolCalls: [], finishReason: 'stop', usage }),
  } as unknown as LlmPort;
  const config = new ConfigService(CONFIG) as unknown as ConfigService<Env, true>;
  return new AiService(llm, {} as unknown as ImagePort, config);
}

function loggedLine(log: jest.SpyInstance): string {
  const calls = log.mock.calls.map((args: unknown[]) => String(args[0]));
  const line = calls.find((text) => text.startsWith('copilot.turn '));
  if (!line) throw new Error(`no copilot.turn log line in: ${calls.join(' | ')}`);
  return line;
}

describe('AiService usage logging', () => {
  let log: jest.SpyInstance;

  beforeEach(() => {
    log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
  });

  afterEach(() => {
    log.mockRestore();
  });

  it('logs cached, cache-write and reasoning tokens after the existing fields', async () => {
    const service = serviceReturning({
      model: 'anthropic/claude-sonnet-5.5',
      promptTokens: 100,
      completionTokens: 20,
      costUsd: 0.00123,
      cachedTokens: 80,
      cacheWriteTokens: 0,
      reasoningTokens: 5,
    });
    await service.converse('copilot.turn', { messages: [{ role: 'user', content: 'hi' }], tools: [] });

    const line = loggedLine(log);
    expect(line).toContain('model=anthropic/claude-sonnet-5.5');
    expect(line).toContain('tokens=100+20 cost=$0.00123');
    expect(line.endsWith('cached=80 cache_write=0 reasoning=5')).toBe(true);
  });

  it('marks fields the gateway did not report as n/a, and keeps the line otherwise unchanged', async () => {
    const service = serviceReturning({
      model: 'anthropic/claude-sonnet-5.5',
      promptTokens: 7,
      completionTokens: 3,
      costUsd: null,
    });
    await service.converse('copilot.turn', { messages: [{ role: 'user', content: 'hi' }], tools: [] });

    const line = loggedLine(log);
    expect(line).toContain('tokens=7+3 cost=n/a');
    expect(line.endsWith('cached=n/a cache_write=n/a reasoning=n/a')).toBe(true);
  });
});
