import type { LlmUsage } from '@/modules/ai';
import { buildRunCostBlock, formatCopilotRunCostLog } from './run-driver';
import { mergeModelUsage, toModelUsageEntry } from './graph/state';

const RATE = 100.22;
const RUN = '01a27dbe-fc2f-7532-9b11-23f1d6021b73';

const calls: LlmUsage[] = [
  { model: 'anthropic/claude-haiku-5.5', promptTokens: 584, completionTokens: 35, costUsd: 0.00007 },
  { model: 'anthropic/claude-sonnet-5.5', promptTokens: 4430, completionTokens: 248, costUsd: 0.01134 },
  { model: 'anthropic/claude-sonnet-5.5', promptTokens: 5719, completionTokens: 551, costUsd: 0.01695 },
  { model: 'anthropic/claude-haiku-5.5', promptTokens: 1031, completionTokens: 52, costUsd: 0.00013 },
];

describe('run cost totals', () => {
  it('equal the sum of the individual call records, per model and overall', () => {
    const entries = mergeModelUsage([], calls.map(toModelUsageEntry));
    const block = buildRunCostBlock(RUN, entries, RATE);

    const sumOf = (pick: (c: LlmUsage) => number) => calls.reduce((total, c) => total + pick(c), 0);
    expect(block.promptTokens).toBe(sumOf((c) => c.promptTokens));
    expect(block.completionTokens).toBe(sumOf((c) => c.completionTokens));
    expect(block.costUsd).toBeCloseTo(sumOf((c) => c.costUsd ?? 0), 6);
    expect(block.costInr).toBeCloseTo((block.costUsd ?? 0) * RATE, 4);

    const sonnet = block.models.find((m) => m.model === 'anthropic/claude-sonnet-5.5');
    const haiku = block.models.find((m) => m.model === 'anthropic/claude-haiku-5.5');
    expect(sonnet).toMatchObject({ calls: 2, promptTokens: 10149, completionTokens: 799 });
    expect(sonnet?.costUsd).toBeCloseTo(0.02829, 6);
    expect(haiku).toMatchObject({ calls: 2, promptTokens: 1615, completionTokens: 87 });
    expect(haiku?.costUsd).toBeCloseTo(0.0002, 6);
  });

  it('keeps the existing [COPILOT_RUN_COST] layout and reports the call count', () => {
    const block = buildRunCostBlock(RUN, mergeModelUsage([], calls.map(toModelUsageEntry)), RATE);
    const text = formatCopilotRunCostLog(block);
    expect(text.split('\n')[0]).toBe('[COPILOT_RUN_COST]');
    expect(text).toContain('AI calls: 4');
    expect(text).toContain('Model: Haiku 5.5 + Sonnet 5.5');
  });

  it('reports the total as unavailable when any call has no provider cost, rather than adding zero', () => {
    const withMissing = [...calls, { model: 'anthropic/claude-haiku-5.5', promptTokens: 10, completionTokens: 1, costUsd: null }];
    const block = buildRunCostBlock(RUN, mergeModelUsage([], withMissing.map(toModelUsageEntry)), RATE);
    expect(block.costUsd).toBeNull();
    expect(block.costInr).toBeNull();
    expect(formatCopilotRunCostLog(block)).toContain('Total cost: unavailable');
  });
});
