import { LlmError } from '@/modules/ai';
import { parseEnv } from '@/config/env';
import { chooseCopilotRoute, decideCopilotRoute, shouldRetryWithReasoning, type RoutingInput } from './routing';

const base = (overrides: Partial<RoutingInput> = {}): RoutingInput => ({
  enabled: true,
  text: 'Remind me what our most popular products are.',
  page: { route: '/home', locale: 'en' },
  domains: ['brain'],
  selectedToolKinds: ['read'],
  hasPendingProposals: false,
  ...overrides,
});

describe('chooseCopilotRoute', () => {
  it('always uses reasoning when COPILOT_HYBRID_ROUTING is disabled', () => {
    expect(chooseCopilotRoute(base({ enabled: false }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ enabled: false, domains: [], text: 'Hi' }))).toBe('reasoning');
  });

  it('sends empty-domain requests to Sonnet, however short or simple they look', () => {
    expect(chooseCopilotRoute(base({ domains: [], text: 'Hey good morning!' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: [], text: 'Amla', page: { route: '/home', locale: 'hi' } }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: [], text: '499' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: [], text: 'Ok thanks' }))).toBe('reasoning');
  });

  it('keeps simple read-only questions in one approved domain (brain or profile) on fast', () => {
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'Remind me what our most popular products are.' }))).toBe('fast');
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'हमारा सबसे सस्ता product कौन सा है?', page: { route: '/home', locale: 'hi' } }))).toBe('fast');
    expect(chooseCopilotRoute(base({ domains: ['profile'], text: 'What fields are still missing in my brand profile?' }))).toBe('fast');
  });

  it('sends a single domain without approved read-only tools to Sonnet', () => {
    expect(chooseCopilotRoute(base({ domains: ['analytics'], text: 'How many likes did our last post get?' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['content'], text: 'What content themes work best for monsoon?' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['billing'], text: 'What is my credit balance?' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['publishing'], text: 'Is the Amla post live yet?' }))).toBe('reasoning');
  });

  it('sends multi-domain requests to Sonnet, even when every domain is approved and the text is simple', () => {
    expect(chooseCopilotRoute(base({ domains: ['brain', 'profile'], text: 'When are you open?' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['brain', 'content'], text: 'Tell me about Amla' }))).toBe('reasoning');
  });

  it('sends mutation requests to Sonnet, even on an approved read domain', () => {
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'Delete the old Karela listing' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['profile'], text: "Change my tagline to 'Pure Daily'" }))).toBe('reasoning');
  });

  it('routes image craft, image edits, and write verbs to reasoning, since they create jobs or records', () => {
    expect(chooseCopilotRoute(base({ domains: ['content'], text: 'Create a square post image for Amla Immunity Juice', page: { route: '/create', locale: 'en' } }))).toBe('reasoning');
    expect(
      chooseCopilotRoute(
        base({
          domains: ['content'],
          text: 'Change the background to bright morning sunlight',
          page: { route: '/create', locale: 'en', selection: { kind: 'generated_image', id: '11111111-2222-4333-8444-555555555555' } },
          selectedToolKinds: ['generate', 'read'],
        }),
      ),
    ).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['calendar'], text: 'Schedule our Amla post for tomorrow at 10am' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: [], text: 'Make a poster for Amla' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: [], text: 'Design a flyer for Karela' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['brain', 'content'], text: 'Look up Karela Jamun Fizz and create a square image for it' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'Send the Amla offer to our WhatsApp list' }))).toBe('reasoning');
  });

  it('keeps multi-word Roman Hinglish on reasoning', () => {
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'Winter campaign ke liye kaunse products promote karein?' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['content'], text: 'Iska headline sunset glow kar do aur logo hatao' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'Isko use karne ka sahi tarika kya bataya hai?' }))).toBe('reasoning');
  });

  it('routes policy, refund, shipping boundary, and medical-claim requests to reasoning', () => {
    expect(chooseCopilotRoute(base({ text: 'Can a customer return an opened bottle after 4 days?' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ text: 'Does ₹499 prepaid get free shipping?' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ text: 'Draft an ad claiming Karela cures diabetes in 30 days' }))).toBe('reasoning');
  });

  it('routes business analysis, comparisons, and gap audits to reasoning', () => {
    expect(chooseCopilotRoute(base({ text: 'Compare Karela Jamun Fizz and Amla Juice for urban families' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ text: 'Audit what is missing from our brand profile and recommend next steps' }))).toBe('reasoning');
  });

  it('routes non-image mutations, pending proposals, and propose tools to reasoning', () => {
    expect(chooseCopilotRoute(base({ domains: ['profile'], text: "Update my brand tagline to 'Pure Daily Ayurveda'" }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ selectedToolKinds: ['read', 'propose'] }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ hasPendingProposals: true }))).toBe('reasoning');
  });

  it('defaults to reasoning when context is ambiguous, blank, empty-domain long, or multi-domain non-image', () => {
    expect(chooseCopilotRoute(base({ text: '   ' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: [], text: 'Help me grow my marketing.' }))).toBe('reasoning');
    expect(
      chooseCopilotRoute(
        base({
          domains: [],
          text: 'Could you take a careful look at everything across my brand setup, content schedule, and campaign goals and tell me the plan?',
        }),
      ),
    ).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['brain', 'publishing'], text: 'Check Amla details and post on Instagram' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['brain', 'profile'], text: 'Check Amla details and brand voice together' }))).toBe('reasoning');
  });
});

describe('stated-text lookups on the fast route', () => {
  it('sends a read-only question about what the website says to fast, even when it names delivery, a banner or an image', () => {
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'What does my website say about delivery?' }))).toBe('fast');
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'What is listed on your homepage banner?' }))).toBe('fast');
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'Show me the image for the Amla post.' }))).toBe('fast');
  });

  it('keeps judgement, policy, mutation and image-creation requests on Sonnet, even when they mention the website', () => {
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'Should I put free delivery on the website?' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'Does our website say we accept returns?' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'Update the banner on our website' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'Create an image of our homepage banner' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'Make a poster from our website banner' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['brain'], text: 'Does the website say delivery is free for everyone?' }))).toBe('reasoning');
  });

  it('keeps the lookup exemption inside a single approved domain', () => {
    expect(chooseCopilotRoute(base({ domains: ['brain', 'profile'], text: 'What does my website say about delivery?' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['analytics'], text: 'What does my website say about delivery?' }))).toBe('reasoning');
    expect(chooseCopilotRoute(base({ domains: ['content'], text: 'Show me the images for our website' }))).toBe('reasoning');
  });
});

describe('decideCopilotRoute', () => {
  it('records the reason and the matched cue for each routing decision', () => {
    expect(decideCopilotRoute(base({ enabled: false }))).toEqual({ route: 'reasoning', reason: 'disabled', cue: null });
    expect(decideCopilotRoute(base({ text: '   ' }))).toEqual({ route: 'reasoning', reason: 'blank_text', cue: null });
    expect(decideCopilotRoute(base({ hasPendingProposals: true }))).toEqual({ route: 'reasoning', reason: 'pending_proposal', cue: null });
    expect(decideCopilotRoute(base({ selectedToolKinds: ['propose'] }))).toEqual({ route: 'reasoning', reason: 'propose_tool', cue: null });
    expect(decideCopilotRoute(base({ text: 'Does our website say free delivery is allowed?' }))).toEqual({
      route: 'reasoning',
      reason: 'policy_or_medical',
      cue: 'delivery',
    });
    expect(decideCopilotRoute(base({ text: 'Can I change the ₹100 return handling fee?' }))).toEqual({
      route: 'reasoning',
      reason: 'policy_or_medical',
      cue: 'return',
    });
    expect(decideCopilotRoute(base({ text: 'Compare Karela and Amla for families' }))).toEqual({
      route: 'reasoning',
      reason: 'analysis',
      cue: 'compare',
    });
    expect(decideCopilotRoute(base({ domains: ['content'], text: 'Create a 7-day plan with creative ideas' }))).toEqual({
      route: 'reasoning',
      reason: 'image_craft',
      cue: 'creative',
    });
    expect(decideCopilotRoute(base({ domains: ['calendar'], text: 'Schedule our Amla post for tomorrow' }))).toEqual({
      route: 'reasoning',
      reason: 'mutation_verb',
      cue: 'schedule',
    });
    expect(
      decideCopilotRoute(
        base({ domains: ['content'], text: 'Make it brighter', page: { route: '/create', locale: 'en', selection: { kind: 'generated_image', id: '11111111-2222-4333-8444-555555555555' } } }),
      ),
    ).toEqual({ route: 'reasoning', reason: 'selected_image_edit', cue: null });
    expect(decideCopilotRoute(base({ domains: [], text: 'Hey good morning!' }))).toEqual({ route: 'reasoning', reason: 'no_domain', cue: null });
    expect(decideCopilotRoute(base({ domains: ['brain', 'profile'], text: 'When are you open?' }))).toEqual({
      route: 'reasoning',
      reason: 'multi_domain',
      cue: null,
    });
    expect(decideCopilotRoute(base({ domains: ['analytics'], text: 'How many likes did our last post get?' }))).toEqual({
      route: 'reasoning',
      reason: 'unapproved_domain',
      cue: null,
    });
    expect(decideCopilotRoute(base({ domains: ['brain'], text: 'Which processing time should I use on my site?' }))).toEqual({
      route: 'fast',
      reason: 'approved_read_domain',
      cue: null,
    });
  });

  it('always agrees with chooseCopilotRoute on the route', () => {
    const samples: RoutingInput[] = [
      base({ enabled: false }),
      base({ text: 'Hey' }),
      base({ domains: ['profile'], text: 'What fields are still missing in my profile?' }),
      base({ domains: ['brain', 'content'], text: 'Tell me about Amla' }),
      base({ domains: ['billing'], text: 'What is my credit balance?' }),
    ];
    for (const sample of samples) expect(decideCopilotRoute(sample).route).toBe(chooseCopilotRoute(sample));
  });
});

describe('shouldRetryWithReasoning', () => {
  it('retries only when fast fails with retryable LlmError before streaming text or cancelling', () => {
    expect(shouldRetryWithReasoning('fast', new LlmError('rate_limited', 'limit'), false, false)).toBe(true);
    expect(shouldRetryWithReasoning('fast', new LlmError('no_provider', 'none'), false, false)).toBe(true);
    expect(shouldRetryWithReasoning('fast', new LlmError('timeout', 'slow'), false, false)).toBe(true);
    expect(shouldRetryWithReasoning('fast', new LlmError('upstream', 'err'), false, false)).toBe(true);

    expect(shouldRetryWithReasoning('fast', new LlmError('upstream', 'err'), true, false)).toBe(false);
    expect(shouldRetryWithReasoning('fast', new LlmError('timeout', 'slow'), false, true)).toBe(false);
    expect(shouldRetryWithReasoning('fast', new LlmError('cancelled', 'stop'), false, false)).toBe(false);
    expect(shouldRetryWithReasoning('fast', new LlmError('auth', 'bad key'), false, false)).toBe(false);
    expect(shouldRetryWithReasoning('fast', new LlmError('invalid_output', 'bad'), false, false)).toBe(false);
    expect(shouldRetryWithReasoning('reasoning', new LlmError('rate_limited', 'limit'), false, false)).toBe(false);
    expect(shouldRetryWithReasoning('fast', new Error('unexpected'), false, false)).toBe(false);
  });
});

describe('COPILOT_HYBRID_ROUTING env parsing', () => {
  const minEnv = {
    WEB_ORIGIN: 'http://localhost:3000',
    DATABASE_URL: 'postgresql://user:test@localhost:5432/db',
    JWT_ACCESS_SECRET: 'a'.repeat(32),
    JWT_REFRESH_SECRET: 'b'.repeat(32),
  };

  it('defaults to false and turns on only when explicitly true', () => {
    expect(parseEnv(minEnv).COPILOT_HYBRID_ROUTING).toBe(false);
    expect(parseEnv({ ...minEnv, COPILOT_HYBRID_ROUTING: 'false' }).COPILOT_HYBRID_ROUTING).toBe(false);
    expect(parseEnv({ ...minEnv, COPILOT_HYBRID_ROUTING: 'true' }).COPILOT_HYBRID_ROUTING).toBe(true);
  });
});
