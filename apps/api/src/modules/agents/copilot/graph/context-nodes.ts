import { Logger } from '@nestjs/common';
import { z } from 'zod';
import type { ToolDomain } from '@/common';
import type { ChatMessage } from '@/modules/ai';
import { RUN_LIMITS } from '../../runtime/run-limits';
import { needsRanking, selectTools } from '../../runtime/tool-selector';
import { SCREEN_SYSTEM, buildSystemPrompt, buildUserTurn } from '../prompts';
import type { CopilotDeps } from './deps';
import { decideCopilotRoute } from './routing';
import { toModelUsageEntry, type CopilotStateUpdate, type CopilotStateValue, type Screen } from './state';
import { fastRouteToolNames } from './tool-policy';

const logger = new Logger('CopilotContext');

const HISTORY_MESSAGES = 8;
const VERBATIM_RECENT_MESSAGES = 4;
const COMPACT_ASSISTANT_CHARS = 350;
const BUSINESS_BUDGET_TOKENS = 1_800;

const IMAGE_TOOL_INTENT =
  /\b(image|images|picture|pictures|photo|photos|creative|creatives|visual|visuals|poster|banner|headline|subheading|background|logo|graphic|flyer|thumbnail|carousel|reel cover|story cover|designed post|square post|portrait post|story ad)\b|तस्वीर|फोटो|पोस्टर|बैनर/i;
const NO_IMAGE_NEGATION =
  /\b(no images?|without (?:an? )?images?|don't (?:create|generate|make) (?:an? )?image|hold off (?:on )?(?:creating|generating) (?:the )?image|text[- ]only)\b/i;

function compactAssistantReply(text: string): string {
  const normalized = text.replace(/\s+/g, ' ').trim();
  if (normalized.length <= COMPACT_ASSISTANT_CHARS) return text;
  return `${normalized.slice(0, COMPACT_ASSISTANT_CHARS - 1).trimEnd()}…`;
}

function compactHistory(recent: { role: 'user' | 'assistant'; content: string }[]): ChatMessage[] {
  const cutoff = Math.max(0, recent.length - VERBATIM_RECENT_MESSAGES);
  return recent.map((m, index): ChatMessage => {
    if (index >= cutoff || m.role === 'user') return { role: m.role, content: m.content };
    return { role: m.role, content: compactAssistantReply(m.content) };
  });
}

const DOMAINS = ['brain', 'profile', 'content', 'calendar', 'publishing', 'analytics', 'billing'] as const;

const screenSchema = z.object({
  verdict: z.enum(['allow', 'block']),
  domains: z.array(z.enum(DOMAINS)).max(DOMAINS.length),
});
const screenJsonSchema = {
  type: 'object',
  properties: {
    verdict: { type: 'string', enum: ['allow', 'block'] },
    domains: { type: 'array', items: { type: 'string', enum: [...DOMAINS] } },
  },
  required: ['verdict', 'domains'],
  additionalProperties: false,
};

// Session, conversation and Business Brain context. Only the L1 core comes in here; deeper
// memory arrives through brain.search when the question needs it.
export async function loadContext(deps: CopilotDeps, state: CopilotStateValue): Promise<CopilotStateUpdate> {
  const { run, memory, conversations } = deps;
  const [history, businessContext, selected] = await Promise.all([
    conversations.history(run.workspaceId, run.conversationId, state.userMessageId, HISTORY_MESSAGES),
    memory
      .buildContext(run.workspaceId, run.brandId, {
        objective: state.text,
        budgetTokens: BUSINESS_BUDGET_TOKENS,
        runId: run.runId,
      })
      .then((context) => ({
        text: context.text,
        seenChunkIds: Array.isArray(context.passages)
          ? context.passages.map((p) => p.chunkId).filter((id): id is string => typeof id === 'string' && id.length > 0)
          : [],
      }))
      .catch((error: unknown) => {
        logger.warn(`Business context failed: ${error instanceof Error ? error.message : 'unknown'}`);
        return { text: '', seenChunkIds: [] as string[] };
      }),
    selectedDetails(deps, state),
  ]);
  const messages: ChatMessage[] = [
    ...compactHistory(history.recent),
    { role: 'user', content: [selected, buildUserTurn(state.text, state.page, new Date())].filter(Boolean).join('\n') },
  ];
  return {
    system: buildSystemPrompt({ brandName: run.brandName, business: businessContext.text, summary: history.summary }),
    messages,
    ...(businessContext.seenChunkIds.length > 0 && { seenChunkIds: businessContext.seenChunkIds }),
  };
}

async function selectedDetails(deps: CopilotDeps, state: CopilotStateValue): Promise<string | null> {
  const selection = state.page?.selection;
  if (!selection) return null;
  const found = deps.registry.describeSelection(deps.run.workspaceId, selection).then((block) => block?.details ?? null);
  return found.catch((error: unknown) => {
    logger.warn(`Selection context failed: ${error instanceof Error ? error.message : 'unknown'}`);
    return null;
  });
}

// Policy screen on what the owner typed, plus the domains it touches for tool selection. Runs
// beside load_context. It fails open: tools are already limited by role and tenant, so a screen
// outage should not take the copilot down.
export async function guardInput(deps: CopilotDeps, state: CopilotStateValue): Promise<CopilotStateUpdate> {
  if (!deps.ai.available) return { screen: { blocked: false, domains: [] } };
  try {
    const { data, usage } = await deps.ai.structured('copilot.screen', {
      system: SCREEN_SYSTEM,
      user: state.text,
      schemaName: 'copilot_screen',
      jsonSchema: screenJsonSchema,
      schema: screenSchema,
      maxOutputTokens: 200,
      timeoutMs: 8_000,
      runId: deps.run.runId,
    });
    await deps.runs.addUsage(deps.run.workspaceId, deps.run.runId, usage, 0);
    return {
      screen: { blocked: data.verdict === 'block', domains: data.domains as ToolDomain[] },
      modelUsage: [toModelUsageEntry(usage)],
    };
  } catch (error) {
    logger.warn(`Input screen failed open: ${error instanceof Error ? error.message : 'unknown'}`);
    return { screen: { blocked: false, domains: [] } };
  }
}

export async function chooseTools(deps: CopilotDeps, state: CopilotStateValue): Promise<CopilotStateUpdate> {
  if (state.screen.blocked) return { tools: [], reasoningTools: [], route: 'reasoning' };
  const roleTools = deps.registry.forRole(deps.run.role);
  const hasSelectedImage = state.page?.selection?.kind === 'generated_image';
  const hasImageIntent =
    hasSelectedImage || (IMAGE_TOOL_INTENT.test(state.text) && !NO_IMAGE_NEGATION.test(state.text));
  const allowed = roleTools.filter((tool) => {
    if (tool.name === 'image.edit') return hasSelectedImage;
    if (tool.name === 'image.generate') return hasImageIntent;
    return true;
  });
  const ranked = needsRanking(allowed, RUN_LIMITS.maxToolsPerStep)
    ? await deps.ranker.rank(state.text, allowed, deps.run.runId)
    : [];
  // Sonnet's full set. Kept in state so a fast turn that falls back to Sonnet gets every tool it needs.
  const reasoningTools = selectTools({
    tools: allowed,
    domains: state.screen.domains,
    route: state.page?.route,
    ranked,
    cap: RUN_LIMITS.maxToolsPerStep,
  });
  // Judged on every allowed tool in the screened domains, not only those offered, so a mutation tool
  // the model could be given later still counts.
  const domainSet = new Set<string>(state.screen.domains);
  const selectedToolKinds = allowed.filter((tool) => domainSet.has(tool.domain)).map((tool) => tool.kind);
  const routeDecision = decideCopilotRoute({
    enabled: Boolean(deps.ai.copilotHybridRouting),
    text: state.text,
    page: state.page,
    domains: state.screen.domains,
    selectedToolKinds,
    hasPendingProposals: state.proposals.length > 0,
  });
  const route = routeDecision.route;
  return {
    route,
    routeDecision,
    reasoningTools,
    tools: route === 'fast' ? fastRouteToolNames(allowed, state.screen.domains) : reasoningTools,
  };
}

export const isBlocked = (screen: Screen) => screen.blocked;
