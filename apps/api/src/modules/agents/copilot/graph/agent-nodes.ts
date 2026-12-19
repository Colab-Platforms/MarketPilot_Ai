import type { LangGraphRunnableConfig } from '@langchain/langgraph';
import { Logger } from '@nestjs/common';
import { LlmError, type ChatMessage, type ConverseResult, type ConverseRoute } from '@/modules/ai';
import { RUN_LIMITS } from '../../runtime/run-limits';
import { fromModelToolName } from '../../runtime/tool-names';
import type { ToolOutcome } from '../../runtime/tool-runner';
import { LAST_STEP_NOTE } from '../prompts';
import { emit, type CopilotDeps } from './deps';
import { shouldRetryWithReasoning } from './routing';
import { toModelUsageEntry, type CopilotStateUpdate, type CopilotStateValue, type OpenProposal } from './state';

const logger = new Logger('CopilotAgent');

// One model step: reason over the transcript, then answer or call tools. Answer text streams to
// the owner as it arrives; tool-call arguments never do.
export async function agentStep(
  deps: CopilotDeps,
  state: CopilotStateValue,
  config: LangGraphRunnableConfig,
): Promise<CopilotStateUpdate> {
  const used = state.usage.promptTokens + state.usage.completionTokens;
  if (used >= RUN_LIMITS.maxTokens) return { stopReason: 'tokens' };

  const step = state.steps + 1;
  const lastStep = step >= RUN_LIMITS.maxSteps;
  const system = lastStep ? `${state.system}\n\n${LAST_STEP_NOTE}` : state.system;
  const startedRoute = state.route;
  let activeRoute: ConverseRoute = startedRoute;
  let streamedText = false;
  const onText = (text: string) => {
    if (text.length > 0) streamedText = true;
    emit(config, { type: 'text.delta', text });
  };
  const callConverse = (selectedRoute: ConverseRoute, toolNames: readonly string[]): Promise<ConverseResult> =>
    deps.ai.converse('copilot.turn', {
      messages: [{ role: 'system', content: system }, ...state.messages],
      tools: lastStep ? [] : deps.registry.specsFor(toolNames),
      onText,
      signal: deps.run.signal,
      runId: deps.run.runId,
      route: selectedRoute,
    });

  let result: ConverseResult;
  let offeredTools = state.tools;
  let escalation: string | null = null;
  try {
    result = await callConverse(activeRoute, offeredTools);
  } catch (error) {
    if (!shouldRetryWithReasoning(activeRoute, error, streamedText, deps.run.signal.aborted)) throw error;
    logger.warn(`Escalating copilot.turn run=${deps.run.runId} step=${step} from fast to reasoning after recoverable error`);
    escalation = `pre_text_error:${error instanceof LlmError ? error.reason : 'unknown'}`;
    activeRoute = 'reasoning';
    offeredTools = state.reasoningTools;
    result = await callConverse('reasoning', offeredTools);
  }
  await deps.runs.addUsage(deps.run.workspaceId, deps.run.runId, result.usage, step);

  const message: ChatMessage = {
    role: 'assistant',
    content: result.content,
    ...(result.toolCalls.length > 0 && { toolCalls: result.toolCalls }),
  };
  return {
    messages: [message],
    steps: step,
    ...(activeRoute !== startedRoute && { route: activeRoute, tools: offeredTools, escalation }),
    usage: {
      promptTokens: state.usage.promptTokens + result.usage.promptTokens,
      completionTokens: state.usage.completionTokens + result.usage.completionTokens,
    },
    modelUsage: [toModelUsageEntry(result.usage)],
  };
}

export function lastToolCalls(state: CopilotStateValue) {
  const last = state.messages[state.messages.length - 1];
  return last?.role === 'assistant' ? (last.toolCalls ?? []) : [];
}

// Runs every tool call from the last step together. Results go back to the model; proposals wait
// for the approval node, which adds their tool messages once the owner decides.
export async function runTools(
  deps: CopilotDeps,
  state: CopilotStateValue,
  config: LangGraphRunnableConfig,
): Promise<CopilotStateUpdate> {
  const calls = lastToolCalls(state);
  const seenPassages = new Set(state.seenChunkIds);
  const runCtx = { ...deps.run, seenPassages };
  const outcomes = await Promise.all(
    calls.map(async (call): Promise<ToolOutcome> => {
      const tool = deps.registry.get(fromModelToolName(call.name));
      emit(config, { type: 'tool.started', callId: call.id, name: tool?.name ?? call.name, label: tool?.label ?? 'Working' });
      const outcome = await deps.runner.run(runCtx, state.steps, call, state.tools);
      emit(config, { type: 'tool.finished', callId: call.id, name: outcome.name, ok: outcome.kind === 'proposal' || outcome.ok });
      return outcome;
    }),
  );

  const messages: ChatMessage[] = [];
  const proposals: OpenProposal[] = [];
  const found = new Set<string>();
  let invalid = state.invalidArgs;
  const escalationCauses = new Set<string>();
  for (const outcome of outcomes) {
    if (outcome.kind === 'proposal') {
      proposals.push({ callId: outcome.callId, actionId: outcome.actionId, block: outcome.block });
      escalationCauses.add('proposal');
      continue;
    }
    messages.push({ role: 'tool', toolCallId: outcome.callId, content: outcome.content });
    if (outcome.block) emit(config, { type: 'ui.block', block: outcome.block });
    if (outcome.invalidArgs) {
      invalid += 1;
      escalationCauses.add('invalid_args');
    }
    outcome.foundTools.forEach((name) => found.add(name));
  }

  // A fast turn that escalates gets Sonnet's full tool set, not the read-only subset it started with.
  const escalated = escalationCauses.size > 0 && state.route === 'fast';
  return {
    messages,
    proposals,
    invalidArgs: invalid,
    tools: [...new Set([...(escalated ? state.reasoningTools : state.tools), ...found])],
    seenChunkIds: [...seenPassages],
    ...(escalated && {
      route: 'reasoning' as const,
      escalation: [...escalationCauses].map((cause) => `post_tool:${cause}`).join(','),
    }),
    ...(invalid > RUN_LIMITS.maxInvalidArgs && { stopReason: 'invalid_args' }),
  };
}
