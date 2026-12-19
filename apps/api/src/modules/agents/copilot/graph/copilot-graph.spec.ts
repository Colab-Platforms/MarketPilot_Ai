import { MemorySaver } from '@langchain/langgraph';
import type { PendingAction } from '@prisma/client';
import { z } from 'zod';
import type { CopilotEvent } from '@marketpilot/contracts';
import { EDIT_ROLES, ALL_ROLES, type AgentToolSource, type AnyTool, type ToolDomain } from '@/common';
import { LlmError, type AiService, type ConverseInput, type ConverseResult } from '@/modules/ai';
import type { MemoryService } from '@/modules/memory';
import type { ConversationStore } from '../../conversations/conversation-store';
import { ExecutionGate } from '../../runtime/execution-gate';
import { ExecutionService } from '../../runtime/execution.service';
import type { NewPendingAction, RunStore } from '../../runtime/run-store';
import type { ToolRanker } from '../../runtime/tool-ranker';
import { ToolRegistry } from '../../runtime/tool-registry';
import { ToolRunner } from '../../runtime/tool-runner';
import { buildCopilotGraph, resumeWith } from './copilot-graph';
import type { CopilotDeps } from './deps';
import type { ApprovalInterrupt, CopilotStateValue } from './state';

const usage = { model: 'test-model', promptTokens: 10, completionTokens: 5, costUsd: 0 };

class FakeRunStore {
  actions = new Map<string, PendingAction>();
  toolCalls: { name: string; status: string }[] = [];

  async recordToolCall(record: { name: string; status: string }) {
    this.toolCalls.push({ name: record.name, status: record.status });
  }
  async createPendingAction(input: NewPendingAction) {
    const id = `00000000-0000-4000-8000-00000000000${this.actions.size + 1}`;
    const row = {
      id,
      toolName: input.toolName,
      proposal: input.proposal.payload,
      status: 'pending',
      idempotencyKey: input.idempotencyKey,
      result: null,
    } as unknown as PendingAction;
    this.actions.set(id, row);
    return row;
  }
  async findPendingAction(_workspaceId: string, id: string) {
    return this.actions.get(id) ?? null;
  }
  async settleAction(_workspaceId: string, id: string, outcome: { ok: boolean; message: string }) {
    const row = this.actions.get(id);
    if (row) Object.assign(row, { status: outcome.ok ? 'executed' : 'failed', result: { message: outcome.message } });
  }
  approve(id: string) {
    const row = this.actions.get(id);
    if (row) row.status = 'approved';
  }
  async addUsage() {}
}

function tools(executed: unknown[]): AgentToolSource {
  const lookup: AnyTool = {
    name: 'test.lookup',
    domain: 'brain',
    kind: 'read',
    label: 'Looking it up',
    description: 'Look something up.',
    args: z.object({ query: z.string().min(1) }).strict(),
    roles: ALL_ROLES,
    run: async (_ctx, args: { query: string }) => ({ found: `opening hours for ${args.query}: 10 to 8` }),
    summarize: (result: { found: string }) => result.found,
  };
  const propose: AnyTool = {
    name: 'profile.propose_update',
    domain: 'profile',
    kind: 'propose',
    label: 'Preparing a change',
    description: 'Propose a profile change.',
    args: z.object({ tagline: z.string().min(1) }).strict(),
    roles: EDIT_ROLES,
    propose: async (_ctx, args: { tagline: string }) => ({
      title: 'Update your tagline',
      summary: 'A shorter tagline',
      changes: [{ label: 'Tagline', before: 'Old', after: args.tagline }],
      credits: 0,
      payload: { tagline: args.tagline },
    }),
    execute: async (_ctx, payload: { tagline: string }) => {
      executed.push(payload);
      return 'Your tagline is updated.';
    },
  };
  return { tools: () => [lookup, propose] };
}

const toolCall = (id: string, name: string, args: unknown) => ({ id, name, arguments: JSON.stringify(args) });
const reply = (content: string, toolCalls: ConverseResult['toolCalls'] = []): ConverseResult => ({
  content,
  toolCalls,
  finishReason: toolCalls.length ? 'tool_calls' : 'stop',
  usage,
});

function setup(
  script: (input: ConverseInput, call: number) => ConverseResult,
  options: { blocked?: boolean; hybridRouting?: boolean; domains?: ToolDomain[] } = {},
) {
  const executed: unknown[] = [];
  const runs = new FakeRunStore();
  const registry = new ToolRegistry([tools(executed)]);
  const execution = new ExecutionService(registry, runs as unknown as RunStore);
  const runner = new ToolRunner(registry, new ExecutionGate(), execution, runs as unknown as RunStore);
  const conversed: ConverseInput[] = [];
  const structuredCalls: Array<{ task: string; runId?: string }> = [];
  const contextRequests: Array<{ objective: string; runId?: string }> = [];
  const ai = {
    available: true,
    copilotHybridRouting: options.hybridRouting ?? false,
    converse: async (_task: string, input: ConverseInput) => {
      conversed.push(input);
      const result = script(input, conversed.length);
      if (result.content) input.onText?.(result.content);
      return result;
    },
    structured: async (task: string, input: { runId?: string }) => {
      structuredCalls.push({ task, runId: input.runId });
      return {
        data:
          task === 'copilot.screen'
            ? { verdict: options.blocked ? 'block' : 'allow', domains: options.domains ?? ['brain'] }
            : { suggestions: ['What else?'] },
        usage,
      };
    },
  } as unknown as AiService;

  const deps: CopilotDeps = {
    run: {
      workspaceId: 'w',
      brandId: 'b',
      userId: 'u',
      role: 'owner',
      runId: 'run-1',
      conversationId: 'c',
      brandName: 'Kala Sarees',
      signal: new AbortController().signal,
    },
    ai,
    memory: {
      buildContext: async (_w: string, _b: string, req: { objective: string; runId?: string }) => {
        contextRequests.push({ objective: req.objective, runId: req.runId });
        return { text: 'Brand: Kala Sarees, Pune' };
      },
    } as unknown as MemoryService,
    conversations: { history: async () => ({ summary: null, recent: [] }) } as unknown as ConversationStore,
    registry,
    ranker: { rank: async () => [] } as unknown as ToolRanker,
    runner,
    execution,
    runs: runs as unknown as RunStore,
  };
  const graph = buildCopilotGraph(deps, new MemorySaver());
  const config = { configurable: { thread_id: 'run-1' } };

  async function drive(input: Parameters<typeof graph.stream>[0]): Promise<CopilotEvent[]> {
    const events: CopilotEvent[] = [];
    for await (const event of await graph.stream(input, { ...config, streamMode: 'custom' })) events.push(event as CopilotEvent);
    return events;
  }
  async function interrupted(): Promise<ApprovalInterrupt | undefined> {
    const state = await graph.getState(config);
    return state.tasks.flatMap((t) => t.interrupts)[0]?.value as ApprovalInterrupt | undefined;
  }
  const start = { text: 'When are you open?', page: { route: '/home' }, userMessageId: 'm1' };
  return { drive, interrupted, start, conversed, structuredCalls, contextRequests, executed, runs, deps, graph, config };
}

const texts = (events: CopilotEvent[]) =>
  events.flatMap((e) => (e.type === 'text.delta' ? [e.text] : [])).join('');

describe('copilot graph', () => {
  it('calls a read tool, feeds the result back, then answers and suggests follow-ups', async () => {
    const t = setup((_input, call) =>
      call === 1 ? reply('', [toolCall('c1', 'test__lookup', { query: 'store' })]) : reply('We are open 10 to 8.'),
    );
    const events = await t.drive(t.start);

    expect(events.map((e) => e.type)).toEqual(['tool.started', 'tool.finished', 'text.delta', 'suggestions']);
    expect(texts(events)).toBe('We are open 10 to 8.');
    const second = t.conversed[1]?.messages ?? [];
    expect(second.at(-1)).toEqual({ role: 'tool', toolCallId: 'c1', content: 'opening hours for store: 10 to 8' });
    expect(t.conversed[0]?.tools.map((s) => s.name)).toEqual(['test__lookup', 'profile__propose_update', 'tools__search']);
    expect(await t.interrupted()).toBeUndefined();
  });

  it('pauses on a proposal, and executes it only after the owner approves', async () => {
    const t = setup((_input, call) =>
      call === 1 ? reply('Here is a shorter one.', [toolCall('c1', 'profile__propose_update', { tagline: 'Handloom, honestly' })]) : reply('Saved.'),
    );
    await t.drive(t.start);

    const pause = await t.interrupted();
    expect(pause?.block).toMatchObject({ type: 'approval', title: 'Update your tagline', status: 'pending' });
    expect(t.executed).toEqual([]);
    expect(t.conversed).toHaveLength(1);

    t.runs.approve(pause?.actionId ?? '');
    const events = await t.drive(resumeWith({ decision: 'approve' }));

    expect(t.executed).toEqual([{ tagline: 'Handloom, honestly' }]);
    expect(t.conversed[1]?.messages.at(-1)).toEqual({ role: 'tool', toolCallId: 'c1', content: 'Done. Your tagline is updated.' });
    expect(texts(events)).toBe('Saved.');
    expect(await t.interrupted()).toBeUndefined();
  });

  it('never executes a rejected proposal and tells the model why', async () => {
    const t = setup((_input, call) =>
      call === 1 ? reply('', [toolCall('c1', 'profile__propose_update', { tagline: 'X' })]) : reply('Okay, left as is.'),
    );
    await t.drive(t.start);
    await t.drive(resumeWith({ decision: 'reject', note: 'too short' }));

    expect(t.executed).toEqual([]);
    expect(t.conversed[1]?.messages.at(-1)?.content).toContain('rejected');
    expect(t.conversed[1]?.messages.at(-1)?.content).toContain('too short');
  });

  it('stops offering tools on the last allowed step', async () => {
    const t = setup((input, call) =>
      input.tools.length > 0 ? reply('', [toolCall(`c${call}`, 'test__lookup', { query: `q${call}` })]) : reply('Here is what I found.'),
    );
    const events = await t.drive(t.start);

    expect(t.conversed).toHaveLength(8);
    expect(t.conversed[7]?.tools).toEqual([]);
    expect(texts(events)).toBe('Here is what I found.');
  });

  it('refuses a blocked message without calling the agent model', async () => {
    const t = setup(() => reply('should not run'), { blocked: true });
    const events = await t.drive(t.start);

    expect(t.conversed).toHaveLength(0);
    expect(events).toEqual([{ type: 'text.delta', text: expect.stringContaining("can't help") }]);
  });

  it('returns an error to the model for a tool it was not offered', async () => {
    const t = setup((_input, call) =>
      call === 1 ? reply('', [toolCall('c1', 'publish__propose_now', {})]) : reply('I cannot do that yet.'),
    );
    await t.drive(t.start);

    expect(t.conversed[1]?.messages.at(-1)?.content).toMatch(/^Error: publish.propose_now is not available/);
    expect(t.runs.toolCalls).toEqual([{ name: 'publish.propose_now', status: 'denied' }]);
  });

  it('propagates runId to buildContext, screen, turn, and suggest AI calls', async () => {
    const t = setup(() => reply('We are open 10 to 8.'));
    await t.drive(t.start);

    expect(t.contextRequests).toEqual([{ objective: 'When are you open?', runId: 'run-1' }]);
    expect(t.structuredCalls).toEqual([
      { task: 'copilot.screen', runId: 'run-1' },
      { task: 'copilot.suggest', runId: 'run-1' },
    ]);
    expect(t.conversed.map((c) => c.runId)).toEqual(['run-1']);
  });

  it('keeps every turn on reasoning when COPILOT_HYBRID_ROUTING is disabled', async () => {
    const t = setup(
      (_input, call) =>
        call === 1 ? reply('', [toolCall('c1', 'test__lookup', { query: 'hours' })]) : reply('10 to 8.'),
      { hybridRouting: false },
    );
    await t.drive(t.start);
    expect(t.conversed.map((c) => c.route)).toEqual(['reasoning', 'reasoning']);
  });

  it('pins fast route across steps when hybrid routing allows it', async () => {
    const t = setup(
      (_input, call) =>
        call === 1 ? reply('', [toolCall('c1', 'test__lookup', { query: 'hours' })]) : reply('10 to 8.'),
      { hybridRouting: true, domains: ['brain'] },
    );
    await t.drive(t.start);
    expect(t.conversed.map((c) => c.route)).toEqual(['fast', 'fast']);
  });

  it('routes policy, Roman Hinglish, and propose domains to reasoning when hybrid routing is enabled', async () => {
    const policy = setup(() => reply('Policy reply.'), { hybridRouting: true, domains: ['brain'] });
    await policy.drive({ ...policy.start, text: 'Can I return an opened bottle for refund?' });
    expect(policy.conversed.map((c) => c.route)).toEqual(['reasoning']);

    const hinglish = setup(() => reply('Winter reply.'), { hybridRouting: true, domains: ['brain'] });
    await hinglish.drive({ ...hinglish.start, text: 'Winter campaign ke liye kaunse products promote karein?' });
    expect(hinglish.conversed.map((c) => c.route)).toEqual(['reasoning']);

    const proposeDomain = setup(() => reply('Update reply.'), { hybridRouting: true, domains: ['profile'] });
    await proposeDomain.drive({ ...proposeDomain.start, text: 'Check profile update readiness.' });
    expect(proposeDomain.conversed.map((c) => c.route)).toEqual(['reasoning']);
  });

  it('falls back once to reasoning on pre-text LlmError, pins subsequent steps, and never duplicates tools', async () => {
    const t = setup(
      (input, call) => {
        if (call === 1 && input.route === 'fast') {
          throw new LlmError('rate_limited', 'gateway busy');
        }
        if (call === 2) return reply('', [toolCall('c1', 'test__lookup', { query: 'store' })]);
        return reply('Open 10 to 8.');
      },
      { hybridRouting: true, domains: ['brain'] },
    );
    const events = await t.drive(t.start);

    expect(t.conversed.map((c) => c.route)).toEqual(['fast', 'reasoning', 'reasoning']);
    expect(t.runs.toolCalls).toEqual([{ name: 'test.lookup', status: 'ok' }]);
    expect(texts(events)).toBe('Open 10 to 8.');
  });

  it('never retries with reasoning after streamed text has already been emitted', async () => {
    const t = setup(
      (input) => {
        input.onText?.('Partial answer ');
        throw new LlmError('upstream', 'stream dropped mid-reply');
      },
      { hybridRouting: true, domains: ['brain'] },
    );
    await expect(t.drive(t.start)).rejects.toThrow('stream dropped mid-reply');
    expect(t.conversed).toHaveLength(1);
    expect(t.conversed[0]?.route).toBe('fast');
  });

  it('escalates post-tool invalidArgs or proposal to reasoning without re-executing completed tools', async () => {
    const invalid = setup(
      (_input, call) =>
        call === 1
          ? reply('', [toolCall('c1', 'test__lookup', { query: 'hours' }), toolCall('c2', 'test__lookup', { query: '' })])
          : reply('Open 10 to 8.'),
      { hybridRouting: true, domains: ['brain'] },
    );
    await invalid.drive(invalid.start);
    expect(invalid.conversed.map((c) => c.route)).toEqual(['fast', 'reasoning']);
    expect(invalid.runs.toolCalls).toHaveLength(2);
    expect(invalid.runs.toolCalls).toEqual(
      expect.arrayContaining([
        { name: 'test.lookup', status: 'ok' },
        { name: 'test.lookup', status: 'error' },
      ]),
    );

    const proposal = setup(
      (_input, call) =>
        call === 1
          ? reply('', [toolCall('c1', 'profile__propose_update', { tagline: 'Pure Daily' })])
          : reply('Updated after approval.'),
      { hybridRouting: true, domains: ['profile'] },
    );
    await proposal.drive({ ...proposal.start, text: "Update my tagline to 'Pure Daily'" });
    const pause = await proposal.interrupted();
    proposal.runs.approve(pause?.actionId ?? '');
    await proposal.drive(resumeWith({ decision: 'approve' }));

    expect(proposal.conversed.map((c) => c.route)).toEqual(['reasoning', 'reasoning']);
    expect(proposal.executed).toEqual([{ tagline: 'Pure Daily' }]);
  });

  it('excludes image.edit without selection and excludes image tools without image intent while keeping routing intact', async () => {
    const extraTools: AgentToolSource = {
      tools: () => [
        {
          name: 'image.generate',
          domain: 'content',
          kind: 'generate',
          label: 'Generating',
          description: 'Generate image.',
          args: z.object({ brief: z.string() }),
          roles: ALL_ROLES,
          pages: ['/create'],
          run: async () => 'ok',
          summarize: () => 'ok',
        },
        {
          name: 'image.edit',
          domain: 'content',
          kind: 'generate',
          label: 'Editing',
          description: 'Edit image.',
          args: z.object({ change: z.string() }),
          roles: ALL_ROLES,
          pages: ['/create'],
          run: async () => 'ok',
          summarize: () => 'ok',
        },
      ],
    };
    const buildWithImage = (hybridRouting: boolean) => {
      const runs = new FakeRunStore();
      const registry = new ToolRegistry([tools([]), extraTools]);
      const execution = new ExecutionService(registry, runs as unknown as RunStore);
      const runner = new ToolRunner(registry, new ExecutionGate(), execution, runs as unknown as RunStore);
      const conversed: ConverseInput[] = [];
      const deps: CopilotDeps = {
        run: {
          workspaceId: 'w',
          brandId: 'b',
          userId: 'u',
          role: 'owner',
          runId: 'run-img',
          conversationId: 'c',
          brandName: 'Kala Sarees',
          signal: new AbortController().signal,
        },
        ai: {
          available: true,
          copilotHybridRouting: hybridRouting,
          converse: async (_task: string, input: ConverseInput) => {
            conversed.push(input);
            return reply('Done.');
          },
          structured: async (task: string) => ({
            data: task === 'copilot.screen' ? { verdict: 'allow', domains: ['content', 'brain'] } : { suggestions: [] },
            usage,
          }),
        } as unknown as AiService,
        memory: { buildContext: async () => ({ text: 'Brand: Kala Sarees', passages: [{ chunkId: 'l1-chunk' }] }) } as unknown as MemoryService,
        conversations: { history: async () => ({ summary: null, recent: [] }) } as unknown as ConversationStore,
        registry,
        ranker: { rank: async () => [] } as unknown as ToolRanker,
        runner,
        execution,
        runs: runs as unknown as RunStore,
      };
      const graph = buildCopilotGraph(deps, new MemorySaver());
      return { graph, conversed };
    };

    const drain = async (stream: AsyncIterable<CopilotEvent>) => {
      const items: CopilotEvent[] = [];
      for await (const event of stream) items.push(event);
      return items;
    };

    const noIntent = buildWithImage(true);
    await drain(
      await noIntent.graph.stream(
        { text: 'What content themes work best for monsoon?', page: { route: '/create', locale: 'en' }, userMessageId: 'm1' },
        { configurable: { thread_id: 'r-noimg' }, streamMode: 'custom' },
      ),
    );
    expect(noIntent.conversed[0]?.tools.map((tool) => tool.name)).not.toContain('image__generate');
    expect(noIntent.conversed[0]?.tools.map((tool) => tool.name)).not.toContain('image__edit');
    expect(noIntent.conversed[0]?.route).toBe('reasoning');

    const withGenIntent = buildWithImage(true);
    await drain(
      await withGenIntent.graph.stream(
        { text: 'Create a square poster image for monsoon.', page: { route: '/create', locale: 'en' }, userMessageId: 'm2' },
        { configurable: { thread_id: 'r-gen' }, streamMode: 'custom' },
      ),
    );
    expect(withGenIntent.conversed[0]?.tools.map((tool) => tool.name)).toContain('image__generate');
    expect(withGenIntent.conversed[0]?.tools.map((tool) => tool.name)).not.toContain('image__edit');

    const withSelection = buildWithImage(true);
    await drain(
      await withSelection.graph.stream(
        {
          text: 'Make the background brighter.',
          page: { route: '/create', locale: 'en', selection: { kind: 'generated_image', id: '00000000-0000-4000-8000-000000000001' } },
          userMessageId: 'm3',
        },
        { configurable: { thread_id: 'r-edit' }, streamMode: 'custom' },
      ),
    );
    expect(withSelection.conversed[0]?.tools.map((tool) => tool.name)).toContain('image__edit');
  });

  it('limits history to 8 messages, compacts older assistant replies, and shares L1 seenChunkIds with tools', async () => {
    const t = setup(
      (_input, call) => (call === 1 ? reply('', [toolCall('c1', 'test__lookup', { query: 'q' })]) : reply('Final.')),
      { domains: ['brain'] },
    );
    const seenHistoryLimits: number[] = [];
    const seenSets: Set<string>[] = [];
    t.deps.conversations = {
      history: async (_w: string, _c: string, _m: string, limit: number) => {
        seenHistoryLimits.push(limit);
        return {
          summary: null,
          recent: [
            { role: 'user', content: 'User turn 1 important constraint ₹499' },
            { role: 'assistant', content: 'A'.repeat(700) },
            { role: 'user', content: 'User turn 2' },
            { role: 'assistant', content: 'B'.repeat(700) },
            { role: 'user', content: 'User turn 3' },
            { role: 'assistant', content: 'C'.repeat(700) },
            { role: 'user', content: 'User turn 4' },
            { role: 'assistant', content: 'D'.repeat(700) },
          ],
        };
      },
    } as unknown as ConversationStore;
    t.deps.memory = {
      buildContext: async () => ({ text: 'Brand: Kala', passages: [{ chunkId: 'chunk-l1' }] }),
    } as unknown as MemoryService;
    const origRun = t.deps.runner.run.bind(t.deps.runner);
    t.deps.runner.run = (runCtx, step, call, offered) => {
      if (runCtx.seenPassages) seenSets.push(runCtx.seenPassages);
      return origRun(runCtx, step, call, offered);
    };

    await t.drive(t.start);
    expect(seenHistoryLimits).toEqual([8]);
    // Step 1 messages: 1 system + 8 history + 1 current turn = 10 messages.
    const step1Msgs = t.conversed[0]?.messages ?? [];
    expect(step1Msgs).toHaveLength(10);
    // Older assistant turns (index 2, 4) are compacted; user turns and last 4 messages stay verbatim.
    expect(step1Msgs[1]?.content).toBe('User turn 1 important constraint ₹499');
    expect((step1Msgs[2]?.content ?? '').length).toBeLessThanOrEqual(350);
    expect((step1Msgs[4]?.content ?? '').length).toBeLessThanOrEqual(350);
    expect(step1Msgs[6]?.content).toHaveLength(700);
    expect(step1Msgs[8]?.content).toHaveLength(700);
    expect(seenSets[0]?.has('chunk-l1')).toBe(true);
  });
});

describe('hybrid tool exposure', () => {
  const FULL_SET = ['test__lookup', 'profile__propose_update', 'tools__search'];
  const offered = (input?: ConverseInput) => (input?.tools ?? []).map((spec) => spec.name);

  it('gives a simple read-only question only its read tool, with no search tool and no mutation tool', async () => {
    const t = setup(() => reply('10 to 8.'), { hybridRouting: true, domains: ['brain'] });
    await t.drive(t.start);
    expect(t.conversed.map((c) => c.route)).toEqual(['fast']);
    expect(offered(t.conversed[0])).toEqual(['test__lookup']);
  });

  it('keeps a profile question on Sonnet with the full set, because the profile domain has a proposal tool', async () => {
    const t = setup(() => reply('Fields.'), { hybridRouting: true, domains: ['profile'] });
    await t.drive({ ...t.start, text: 'What fields are still missing in my profile?' });
    expect(t.conversed.map((c) => c.route)).toEqual(['reasoning']);
    expect(offered(t.conversed[0])).toEqual(FULL_SET);
  });

  it('gives Sonnet the full set after a fast turn escalates on invalid arguments', async () => {
    const t = setup(
      (_input, call) => (call === 1 ? reply('', [toolCall('c1', 'test__lookup', {})]) : reply('Open 10 to 8.')),
      { hybridRouting: true, domains: ['brain'] },
    );
    await t.drive(t.start);
    expect(t.conversed.map((c) => c.route)).toEqual(['fast', 'reasoning']);
    expect(offered(t.conversed[0])).toEqual(['test__lookup']);
    expect(offered(t.conversed[1])).toEqual(FULL_SET);
  });

  it('gives an image request the full tool set on Sonnet', async () => {
    const t = setup(() => reply('Making it.'), { hybridRouting: true, domains: ['content'] });
    await t.drive({ ...t.start, text: 'Create a square poster image for monsoon.' });
    expect(t.conversed.map((c) => c.route)).toEqual(['reasoning']);
    expect(offered(t.conversed[0])).toEqual(FULL_SET);
  });

  it('gives a multi-domain request the full tool set on Sonnet', async () => {
    const t = setup(() => reply('Open 10 to 8.'), { hybridRouting: true, domains: ['brain', 'profile'] });
    await t.drive(t.start);
    expect(t.conversed.map((c) => c.route)).toEqual(['reasoning']);
    expect(offered(t.conversed[0])).toEqual(FULL_SET);
  });

  it('gives a mutation request the full tool set on Sonnet', async () => {
    const t = setup(() => reply('Ready to change it.'), { hybridRouting: true, domains: ['profile'] });
    await t.drive({ ...t.start, text: "Update my brand tagline to 'Fresh Start'" });
    expect(t.conversed.map((c) => c.route)).toEqual(['reasoning']);
    expect(offered(t.conversed[0])).toEqual(FULL_SET);
  });

  it('gives Sonnet the full tool set after a fast turn falls back, and keeps it for later steps', async () => {
    const t = setup(
      (input, call) => {
        if (call === 1 && input.route === 'fast') throw new LlmError('rate_limited', 'gateway busy');
        if (call === 2) return reply('', [toolCall('c1', 'test__lookup', { query: 'store' })]);
        return reply('Open 10 to 8.');
      },
      { hybridRouting: true, domains: ['brain'] },
    );
    await t.drive(t.start);
    expect(t.conversed.map((c) => c.route)).toEqual(['fast', 'reasoning', 'reasoning']);
    expect(offered(t.conversed[0])).toEqual(['test__lookup']);
    expect(offered(t.conversed[1])).toEqual(FULL_SET);
    expect(offered(t.conversed[2])).toEqual(FULL_SET);
  });

  it('refuses a mutation the fast turn was never offered, so it cannot execute', async () => {
    const t = setup(
      (_input, call) =>
        call === 1
          ? reply('', [toolCall('c1', 'profile__propose_update', { tagline: 'Sneaky' })])
          : reply('I can only read that.'),
      { hybridRouting: true, domains: ['brain'] },
    );
    await t.drive(t.start);
    expect(t.conversed[0]?.route).toBe('fast');
    expect(t.executed).toEqual([]);
    expect(t.runs.actions.size).toBe(0);
    expect(t.runs.toolCalls.every((call) => call.status !== 'ok')).toBe(true);
  });

  it('records the initial route decision and the escalation reason in the run state', async () => {
    const t = setup(
      (input, call) => {
        if (call === 1 && input.route === 'fast') throw new LlmError('rate_limited', 'gateway busy');
        return reply('Open 10 to 8.');
      },
      { hybridRouting: true, domains: ['brain'] },
    );
    await t.drive(t.start);
    const values = (await t.graph.getState(t.config)).values as CopilotStateValue;
    expect(values.routeDecision).toEqual({ route: 'fast', reason: 'approved_read_domain', cue: null });
    expect(values.route).toBe('reasoning');
    expect(values.escalation).toBe('pre_text_error:rate_limited');
  });

  it('keeps every turn on the full tool set when hybrid routing is off', async () => {
    const t = setup(() => reply('10 to 8.'), { hybridRouting: false, domains: ['brain'] });
    await t.drive(t.start);
    expect(t.conversed.map((c) => c.route)).toEqual(['reasoning']);
    expect(offered(t.conversed[0])).toEqual(FULL_SET);
  });
});
