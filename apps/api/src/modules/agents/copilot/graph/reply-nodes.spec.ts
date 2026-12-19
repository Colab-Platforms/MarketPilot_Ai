import { LlmError, type AiService } from '@/modules/ai';
import type { CopilotDeps } from './deps';
import { respond, SUGGEST_MAX_OUTPUT_TOKENS } from './reply-nodes';
import type { CopilotStateValue } from './state';

const usage = { model: 'anthropic/claude-haiku-5.5', promptTokens: 1000, completionTokens: 60, costUsd: 0.00013 };

function harness(structured: jest.Mock, available = true) {
  const addUsage = jest.fn(async () => undefined);
  const deps = {
    ai: { available, structured } as unknown as AiService,
    runs: { addUsage },
    run: { workspaceId: 'ws', runId: 'run-1' },
  } as unknown as CopilotDeps;
  const events: unknown[] = [];
  const config = { writer: (event: unknown) => events.push(event) } as never;
  const state = {
    text: 'What are my products?',
    messages: [{ role: 'assistant', content: 'You sell Amla Juice and Karela Fizz.' }],
    steps: 1,
    stopReason: null,
  } as unknown as CopilotStateValue;
  return { deps, config, state, events, addUsage };
}

describe('respond: follow-up suggestions', () => {
  it('asks for the raised output cap, which is only billed when tokens are actually generated', async () => {
    const structured = jest.fn(async () => ({ data: { suggestions: [] }, usage }));
    const h = harness(structured);

    await respond(h.deps, h.state, h.config);

    expect(SUGGEST_MAX_OUTPUT_TOKENS).toBeGreaterThanOrEqual(400);
    expect(structured).toHaveBeenCalledWith('copilot.suggest', expect.objectContaining({ maxOutputTokens: SUGGEST_MAX_OUTPUT_TOKENS }));
  });

  it('emits at most three suggestions and records their usage once', async () => {
    const structured = jest.fn(async () => ({
      data: { suggestions: ['One', 'Two', 'Three', 'Four'] },
      usage,
    }));
    const h = harness(structured);

    const update = await respond(h.deps, h.state, h.config);

    expect(h.events).toEqual([{ type: 'suggestions', items: ['One', 'Two', 'Three'] }]);
    expect(h.addUsage).toHaveBeenCalledTimes(1);
    expect(update).toEqual({ modelUsage: [expect.objectContaining({ model: 'anthropic/claude-haiku-5.5', calls: 1 })] });
  });

  it('drops only the suggestions when the answer is cut off, without failing the turn', async () => {
    const structured = jest.fn(async () => {
      throw new LlmError('invalid_output', 'The model ran out of output space before finishing');
    });
    const h = harness(structured);

    await expect(respond(h.deps, h.state, h.config)).resolves.toEqual({});

    expect(h.events).toEqual([]);
    expect(h.addUsage).not.toHaveBeenCalled();
  });

  it('makes no call when the AI service is unavailable', async () => {
    const structured = jest.fn();
    const h = harness(structured, false);

    await expect(respond(h.deps, h.state, h.config)).resolves.toEqual({});

    expect(structured).not.toHaveBeenCalled();
    expect(h.events).toEqual([]);
  });
});
