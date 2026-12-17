import { buildRunCostBlock, formatCopilotRunCostLog } from './run-driver';
import { mergeModelUsage, type ModelUsageEntry } from './graph/state';

describe('buildRunCostBlock', () => {
  it('aggregates single-model usage with exact USD and INR conversions', () => {
    const merged = mergeModelUsage(
      [],
      [{ model: 'anthropic/claude-haiku-5.5', promptTokens: 1250, completionTokens: 320, costUsd: 0.00818, calls: 1 }],
    );
    const block = buildRunCostBlock('run-1', merged, 100.225);

    expect(block).toEqual({
      type: 'run_cost',
      runId: 'run-1',
      promptTokens: 1250,
      completionTokens: 320,
      costUsd: 0.00818,
      costInr: 0.81984,
      models: [
        {
          model: 'anthropic/claude-haiku-5.5',
          promptTokens: 1250,
          completionTokens: 320,
          costUsd: 0.00818,
          costInr: 0.81984,
          calls: 1,
        },
      ],
    });
  });

  it('produces model-wise breakdowns across multi-model runs', () => {
    const entries: ModelUsageEntry[] = [
      { model: 'anthropic/claude-haiku-5.5', promptTokens: 600, completionTokens: 25, costUsd: 0.00007, calls: 1 },
      { model: 'openai/text-embedding-3-large', promptTokens: 20, completionTokens: 0, costUsd: 0.00001, calls: 1 },
      { model: 'anthropic/claude-sonnet-5.5', promptTokens: 4000, completionTokens: 200, costUsd: 0.01, calls: 1 },
      { model: 'anthropic/claude-haiku-5.5', promptTokens: 700, completionTokens: 50, costUsd: 0.0001, calls: 1 },
    ];
    const block = buildRunCostBlock('run-multi', mergeModelUsage([], entries), 100);

    expect(block.promptTokens).toBe(5320);
    expect(block.completionTokens).toBe(275);
    expect(block.costUsd).toBe(0.01018);
    expect(block.costInr).toBe(1.018);
    expect(block.models).toEqual([
      {
        model: 'anthropic/claude-haiku-5.5',
        promptTokens: 1300,
        completionTokens: 75,
        costUsd: 0.00017,
        costInr: 0.017,
        calls: 2,
      },
      {
        model: 'openai/text-embedding-3-large',
        promptTokens: 20,
        completionTokens: 0,
        costUsd: 0.00001,
        costInr: 0.001,
        calls: 1,
      },
      {
        model: 'anthropic/claude-sonnet-5.5',
        promptTokens: 4000,
        completionTokens: 200,
        costUsd: 0.01,
        costInr: 1,
        calls: 1,
      },
    ]);
  });

  it('preserves null costUsd/costInr when any call omits cost instead of guessing $0', () => {
    const merged = mergeModelUsage(
      [{ model: 'anthropic/claude-haiku-5.5', promptTokens: 500, completionTokens: 20, costUsd: 0.00007, calls: 1 }],
      [{ model: 'anthropic/claude-sonnet-5.5', promptTokens: 1000, completionTokens: 100, costUsd: null, calls: 1 }],
    );
    const block = buildRunCostBlock('run-missing', merged, 100.225);

    expect(block.costUsd).toBeNull();
    expect(block.costInr).toBeNull();
    expect(block.models[0]?.costUsd).toBe(0.00007);
    expect(block.models[1]?.costUsd).toBeNull();
    expect(block.models[1]?.costInr).toBeNull();
  });

  it('marks total cost unavailable when no model usage was recorded', () => {
    expect(buildRunCostBlock('run-empty', [], 100.225)).toEqual({
      type: 'run_cost',
      runId: 'run-empty',
      promptTokens: 0,
      completionTokens: 0,
      costUsd: null,
      costInr: null,
      models: [],
    });
  });
});

describe('formatCopilotRunCostLog', () => {
  it('formats single-model run cost in USD and INR with call count', () => {
    const block = buildRunCostBlock(
      'run-haiku-1',
      [{ model: 'anthropic/claude-haiku-5.5', promptTokens: 1250, completionTokens: 320, costUsd: 0.00818, calls: 1 }],
      100.225,
    );
    const formatted = formatCopilotRunCostLog(block);

    expect(formatted).toBe(
      [
        '[COPILOT_RUN_COST]',
        'Run ID: run-haiku-1',
        'Model: Haiku 5.5',
        'AI calls: 1',
        'Input tokens: 1250',
        'Output tokens: 320',
        'Total cost: $0.008180',
        'Total cost: ₹0.82',
        'Models:',
        '  - Haiku 5.5 (anthropic/claude-haiku-5.5): calls=1 | input=1250 | output=320 | cost=$0.008180 | cost=₹0.82',
      ].join('\n'),
    );
  });

  it('formats multi-model runs including embeddings with per-model breakdown and combined total', () => {
    const merged = mergeModelUsage(
      [{ model: 'anthropic/claude-haiku-5.5', promptTokens: 600, completionTokens: 25, costUsd: 0.00007, calls: 1 }],
      [
        { model: 'openai/text-embedding-3-large', promptTokens: 20, completionTokens: 0, costUsd: 0.00001, calls: 1 },
        { model: 'anthropic/claude-sonnet-5.5', promptTokens: 4000, completionTokens: 200, costUsd: 0.01, calls: 1 },
      ],
    );
    const formatted = formatCopilotRunCostLog(buildRunCostBlock('run-multi-1', merged, 100));

    expect(formatted).toContain('Model: Haiku 5.5 + Embeddings + Sonnet 5.5');
    expect(formatted).toContain('AI calls: 3');
    expect(formatted).toContain('Input tokens: 4620');
    expect(formatted).toContain('Output tokens: 225');
    expect(formatted).toContain('Total cost: $0.0101');
    expect(formatted).toContain('Total cost: ₹1.01');
    expect(formatted).toContain('Haiku 5.5 (anthropic/claude-haiku-5.5): calls=1 | input=600 | output=25 | cost=$0.000070 | cost=₹0.0070');
    expect(formatted).toContain('Embeddings (openai/text-embedding-3-large): calls=1 | input=20 | output=0 | cost=$0.000010 | cost=₹0.0010');
    expect(formatted).toContain('Sonnet 5.5 (anthropic/claude-sonnet-5.5): calls=1 | input=4000 | output=200 | cost=$0.0100 | cost=₹1.00');
  });

  it('prints unavailable instead of $0 or estimates when any model cost is null', () => {
    const merged = mergeModelUsage(
      [{ model: 'anthropic/claude-haiku-5.5', promptTokens: 500, completionTokens: 20, costUsd: 0.00007, calls: 1 }],
      [{ model: 'anthropic/claude-sonnet-5.5', promptTokens: 1000, completionTokens: 100, costUsd: null, calls: 1 }],
    );
    const formatted = formatCopilotRunCostLog(buildRunCostBlock('run-null-1', merged, 100.225));

    expect(formatted).toContain('Total cost: unavailable');
    expect(formatted).toContain('Haiku 5.5 (anthropic/claude-haiku-5.5): calls=1 | input=500 | output=20 | cost=$0.000070 | cost=₹0.0070');
    expect(formatted).toContain('Sonnet 5.5 (anthropic/claude-sonnet-5.5): calls=1 | input=1000 | output=100 | cost=unavailable | cost=unavailable');
  });
});
