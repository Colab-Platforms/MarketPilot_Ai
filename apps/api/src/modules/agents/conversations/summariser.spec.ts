import { Logger } from '@nestjs/common';
import type { CopilotMessage, Conversation } from '@prisma/client';
import type { AiService, LlmUsage } from '@/modules/ai';
import type { ConversationStore } from './conversation-store';
import { SUMMARY_TRIGGER, Summariser } from './summariser';

const usage: LlmUsage = {
  model: 'anthropic/claude-haiku-5.5',
  promptTokens: 1200,
  completionTokens: 90,
  costUsd: 0.000123,
};

function messages(count: number): CopilotMessage[] {
  return Array.from({ length: count }, (_, index) => ({
    id: `00000000-0000-4000-8000-${String(index + 1).padStart(12, '0')}`,
    workspaceId: 'ws',
    conversationId: 'conv',
    runId: null,
    role: index % 2 === 0 ? 'user' : 'assistant',
    content: `message ${index + 1}`,
    blocks: [],
    promptTokens: null,
    completionTokens: null,
    createdAt: new Date(Date.UTC(2026, 11, 16, 10, index)),
  })) as unknown as CopilotMessage[];
}

function fixture(structured: jest.Mock, count = SUMMARY_TRIGGER + 2) {
  const saveSummary = jest.fn(async () => undefined);
  const conversations = {
    unsummarized: async () => ({ conversation: { summary: null } as Conversation, messages: messages(count) }),
    saveSummary,
  } as unknown as ConversationStore;
  const ai = { available: true, structured } as unknown as AiService;
  return { summariser: new Summariser(ai, conversations), saveSummary };
}

describe('Summariser cost attribution', () => {
  afterEach(() => jest.restoreAllMocks());

  it('logs the summary call once, with its model, tokens and cost, and tags it with the run', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const structured = jest.fn(async () => ({ data: { summary: 'Owner sells Ayurvedic juices.' }, usage }));
    const { summariser, saveSummary } = fixture(structured);

    await summariser.refresh('ws', 'conv', 'run-1');

    expect(structured).toHaveBeenCalledTimes(1);
    expect(structured).toHaveBeenCalledWith('copilot.summarize', expect.objectContaining({ runId: 'run-1' }));
    const summaryLogs = log.mock.calls.map((call) => String(call[0])).filter((text) => text.includes('[COPILOT_SUMMARY_COST]'));
    expect(summaryLogs).toHaveLength(1);
    expect(summaryLogs[0]).toContain('Conversation ID: conv');
    expect(summaryLogs[0]).toContain('Run ID: run-1');
    expect(summaryLogs[0]).toContain('Model: anthropic/claude-haiku-5.5');
    expect(summaryLogs[0]).toContain('Input tokens: 1200');
    expect(summaryLogs[0]).toContain('Output tokens: 90');
    expect(summaryLogs[0]).toContain('Total cost: $0.000123');
    expect(summaryLogs[0]).not.toContain('Owner sells');
    expect(saveSummary).toHaveBeenCalledTimes(1);
  });

  it('logs the summary spend before saving, so a failed save still leaves the cost visible', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const structured = jest.fn(async () => ({ data: { summary: 'x' }, usage }));
    const { summariser, saveSummary } = fixture(structured);
    saveSummary.mockRejectedValueOnce(new Error('write failed'));

    await summariser.refresh('ws', 'conv');

    const summaryLogs = log.mock.calls.map((call) => String(call[0])).filter((text) => text.includes('[COPILOT_SUMMARY_COST]'));
    expect(summaryLogs).toHaveLength(1);
    expect(summaryLogs[0]).toContain('Run ID: none');
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('write failed'));
  });

  it('logs no spend and saves nothing when the summary call fails, and never throws', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const structured = jest.fn(async () => {
      throw new Error('model timed out');
    });
    const { summariser, saveSummary } = fixture(structured);

    await expect(summariser.refresh('ws', 'conv', 'run-1')).resolves.toBeUndefined();

    const summaryLogs = log.mock.calls.map((call) => String(call[0])).filter((text) => text.includes('[COPILOT_SUMMARY_COST]'));
    expect(summaryLogs).toHaveLength(0);
    expect(saveSummary).not.toHaveBeenCalled();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('model timed out'));
  });

  it('makes no model call and logs no spend below the trigger', async () => {
    const log = jest.spyOn(Logger.prototype, 'log').mockImplementation(() => undefined);
    const structured = jest.fn();
    const { summariser } = fixture(structured, SUMMARY_TRIGGER);

    await summariser.refresh('ws', 'conv', 'run-1');

    expect(structured).not.toHaveBeenCalled();
    expect(log.mock.calls.some((call) => String(call[0]).includes('[COPILOT_SUMMARY_COST]'))).toBe(false);
  });
});
