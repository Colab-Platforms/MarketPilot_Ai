import type { LlmUsage } from '@/modules/ai';

function formatUsd(value: number | null): string {
  if (value === null) return 'unavailable';
  const decimals = value > 0 && value < 0.01 ? 6 : 4;
  return `$${value.toFixed(decimals)}`;
}

// The background summary runs after the reply's cost block is printed, so it gets its own block.
// Carries counts, model and cost only, never the transcript or the summary text.
export function formatSummaryCostLog(input: { conversationId: string; runId?: string; usage: LlmUsage }): string {
  return [
    '[COPILOT_SUMMARY_COST]',
    `Conversation ID: ${input.conversationId}`,
    `Run ID: ${input.runId ?? 'none'}`,
    `Model: ${input.usage.model}`,
    `Input tokens: ${input.usage.promptTokens}`,
    `Output tokens: ${input.usage.completionTokens}`,
    `Total cost: ${formatUsd(input.usage.costUsd)}`,
  ].join('\n');
}
