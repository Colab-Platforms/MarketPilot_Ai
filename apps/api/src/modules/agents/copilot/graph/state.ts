import { Annotation } from '@langchain/langgraph';
import type { PageContext, UiBlock } from '@marketpilot/contracts';
import type { ToolDomain } from '@/common';
import type { ChatMessage, ConverseRoute, LlmUsage } from '@/modules/ai';
import type { RouteDecision } from './routing';

export interface Screen {
  blocked: boolean;
  domains: ToolDomain[];
}

export interface OpenProposal {
  callId: string;
  actionId: string;
  block: Extract<UiBlock, { type: 'approval' }>;
}

export interface ApprovalInterrupt {
  actionId: string;
  block: Extract<UiBlock, { type: 'approval' }>;
}

export interface ApprovalResume {
  decision: 'approve' | 'reject';
  note?: string;
}

export interface Usage {
  promptTokens: number;
  completionTokens: number;
}

export interface ModelUsageEntry {
  model: string;
  promptTokens: number;
  completionTokens: number;
  costUsd: number | null;
  calls: number;
}

export function toModelUsageEntry(usage: LlmUsage): ModelUsageEntry {
  return {
    model: usage.model,
    promptTokens: usage.promptTokens,
    completionTokens: usage.completionTokens,
    costUsd: usage.costUsd,
    calls: 1,
  };
}

export function mergeModelUsage(current: ModelUsageEntry[], next: ModelUsageEntry[]): ModelUsageEntry[] {
  const byModel = new Map<string, ModelUsageEntry>();
  for (const entry of [...current, ...next]) {
    const existing = byModel.get(entry.model);
    if (!existing) {
      byModel.set(entry.model, { ...entry });
      continue;
    }
    existing.promptTokens += entry.promptTokens;
    existing.completionTokens += entry.completionTokens;
    existing.calls += entry.calls;
    existing.costUsd =
      existing.costUsd === null || entry.costUsd === null ? null : existing.costUsd + entry.costUsd;
  }
  return [...byModel.values()];
}

const last = <T>(init: () => T) => Annotation<T>({ reducer: (_current, next) => next, default: init });

// Checkpointed after every step, so a run can pause for approval and resume hours later.
// Only what the next step needs lives here; the conversation itself is in our own tables.
export const CopilotState = Annotation.Root({
  text: last<string>(() => ''),
  // The stored owner message for this turn, left out of the history read back from the database.
  userMessageId: last<string>(() => ''),
  page: last<PageContext | null>(() => null),
  system: last<string>(() => ''),
  // This turn's transcript for the model: history, the owner's message, then assistant and tool turns.
  messages: Annotation<ChatMessage[]>({ reducer: (current, next) => current.concat(next), default: () => [] }),
  screen: last<Screen>(() => ({ blocked: false, domains: [] })),
  route: last<ConverseRoute>(() => 'reasoning'),
  // Why the turn took its route, for the run's routing log. Null when the screen blocked the turn.
  routeDecision: last<RouteDecision | null>(() => null),
  // What moved a fast turn to Sonnet mid-run, for the run's routing log. Null when nothing did.
  escalation: last<string | null>(() => null),
  // Tools offered on the current route: a fast turn's read-only subset, otherwise the full set.
  tools: last<string[]>(() => []),
  // Sonnet's full tool set for this turn, used when a fast turn falls back to reasoning.
  reasoningTools: last<string[]>(() => []),
  seenChunkIds: Annotation<string[]>({ reducer: (current, next) => [...new Set([...current, ...next])], default: () => [] }),
  steps: last<number>(() => 0),
  invalidArgs: last<number>(() => 0),
  usage: last<Usage>(() => ({ promptTokens: 0, completionTokens: 0 })),
  modelUsage: Annotation<ModelUsageEntry[]>({ reducer: mergeModelUsage, default: () => [] }),
  proposals: last<OpenProposal[]>(() => []),
  // Set when a limit ends the run; the reply then says so.
  stopReason: last<string | null>(() => null),
});

export type CopilotStateValue = typeof CopilotState.State;
export type CopilotStateUpdate = typeof CopilotState.Update;
