import { LlmError, type LlmPort, type LlmUsage } from '@/infra/llm-providers';
import { STRATEGY_JSON_SCHEMA, composeStrategyPrompt, strategyAnswerSchema, type StrategyAnswer, type StrategyInput } from './strategy-prompt';

export const STRATEGY_PROMPT_VERSION = 'strategy.generate@4';

export interface StrategyResult {
  answer: StrategyAnswer;
  usage: LlmUsage;
  promptVersion: string;
}

export async function writeStrategy(llm: LlmPort, model: string, input: StrategyInput): Promise<StrategyResult> {
  const { system, user } = composeStrategyPrompt(input);
  const response = await llm.generateStructured({
    task: 'strategy.generate',
    model,
    system,
    user,
    schemaName: 'content_strategy',
    jsonSchema: STRATEGY_JSON_SCHEMA,
    maxOutputTokens: 10_000,
    timeoutMs: 180_000,
  });
  const parsed = strategyAnswerSchema.safeParse(response.data);
  if (!parsed.success) throw new LlmError('invalid_output', 'The content strategy did not match its schema');
  return { answer: parsed.data, usage: response.usage, promptVersion: STRATEGY_PROMPT_VERSION };
}
