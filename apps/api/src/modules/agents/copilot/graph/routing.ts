import type { PageContext } from '@marketpilot/contracts';
import type { ToolDomain, ToolKind } from '@/common';
import { LlmError, type ConverseRoute } from '@/modules/ai';
import { FAST_READ_DOMAINS } from './tool-policy';

export interface RoutingInput {
  enabled: boolean;
  text: string;
  page: PageContext | null;
  domains: readonly ToolDomain[];
  selectedToolKinds: readonly ToolKind[];
  hasPendingProposals: boolean;
}

// Recoverable upstream/provider failures safe to retry before any streamed text is sent.
const RETRYABLE_REASONS = new Set(['rate_limited', 'no_provider', 'timeout', 'upstream']);

const DEVANAGARI_SCRIPT = /[\u0900-\u097F]/;

// Unambiguous Roman Hinglish tokens (never standalone English words) to keep multi-word Roman Hinglish on Sonnet.
const ROMAN_HINGLISH_CUES =
  /\b(kya|kaun|kaunse|kaunsa|kaunsi|kaisi|kaise|kaisa|hamari|hamara|hamare|humari|humara|humare|karein|karo|karna|kardo|batao|bataiye|bataya|chahiye|iska|isko|iske|iski|mujhe|humein|hume|aapka|aapki|aapke|mein|nahi|nahin|thoda|zyada|banao|dikhao|likho|samjhao|kitna|kitne|kitni|kyun|kyunki|lekin|abhi|pehle|walon|wala|wali|sakta|sakti|liye|rakhna|rakhni|hoga|hogi|hain|hai|aur)\b/i;

const POLICY_OR_MEDICAL_CUES =
  /\b(refund|refunds|return|returns|returnable|replace|replacement|exchange|policy|policies|warranty|guarantee|shipping|delivery|cod|cash on delivery|threshold|eligible|qualify|hygiene|cure|cures|treat|treats|diabetes|medical|diagnos\w*|terms|legal|compliance)\b/i;

const ANALYSIS_CUES =
  /\b(analy[sz]e|analysis|strateg\w*|compar\w*|recommend\w*|prioriti[sz]\w*|audit|hesitat\w*|positioning|funnel|conversion|gaps?|why might|review our)\b/i;

// Anything that changes, sends, books or schedules something for the owner's business.
const MUTATION_CUES =
  /\b(propose|update|change|edit|modify|set|delete|remove|rename|save|overwrite|schedule|publish|send|reply|approve|reject|cancel|pause|activate|connect|upload|add|create|make|generate|book|post (?:on|to|it|this|that))\b/i;

const IMAGE_CRAFT_CUES =
  /\b(image|images|picture|pictures|photo|photos|creative|creatives|visual|visuals|poster|banner|headline|subheading|background|logo|graphic|design|flyer|collage|illustration)\b/i;

const AMBIGUOUS_BROAD_CUES =
  /\b(grow my|marketing plan|what should i do|help me with marketing|help me grow)\b/i;

// A question about what the owner's own website or page already says is a read-only lookup. It only
// exempts the policy and image words named below, and only when nothing in it asks for a judgement
// or a change. Anything else stays on the cue rules above.
const STATED_TEXT_SOURCE = /\b(website|site|homepage|home page|about page|banner|our page)\b/i;
const STATED_TEXT_VERB = /\b(say|says|mention|mentions|listed|written|stated|shown)\b/i;
const JUDGEMENT_CUES =
  /\b(should|can|could|allowed|allow|eligible|qualify|free|charge|charges|fee|fees|legal|refund|refunds|return|returns|policy|policies|guarantee|warranty|cure|cures|claim|claims|compare|better|best)\b/i;
const IMAGE_VIEW_VERB = /\b(show|view|see|list|display)\b/i;
const IMAGE_NOUN = /\b(image|images|picture|pictures|photo|photos|visual|visuals|banner)\b/i;
const STATED_LOOKUP_POLICY_WORDS: ReadonlySet<string> = new Set(['delivery', 'shipping']);

function isStatedTextLookup(text: string): boolean {
  return (
    STATED_TEXT_SOURCE.test(text) &&
    STATED_TEXT_VERB.test(text) &&
    !JUDGEMENT_CUES.test(text) &&
    !MUTATION_CUES.test(text)
  );
}

function isImageViewLookup(text: string): boolean {
  return IMAGE_VIEW_VERB.test(text) && IMAGE_NOUN.test(text) && !JUDGEMENT_CUES.test(text) && !MUTATION_CUES.test(text);
}

// Why a turn went to a route. Logged with the run so every routing decision can be explained afterwards.
export type RouteReason =
  | 'disabled'
  | 'blank_text'
  | 'pending_proposal'
  | 'propose_tool'
  | 'roman_hinglish'
  | 'policy_or_medical'
  | 'analysis'
  | 'ambiguous_broad'
  | 'selected_image_edit'
  | 'image_craft'
  | 'mutation_verb'
  | 'no_domain'
  | 'multi_domain'
  | 'unapproved_domain'
  | 'approved_read_domain';

export interface RouteDecision {
  route: ConverseRoute;
  reason: RouteReason;
  // The text that matched a cue, lowercased. Null when the reason is not a text cue.
  cue: string | null;
}

function cueOf(pattern: RegExp, text: string): string | null {
  return pattern.exec(text)?.[0].toLowerCase() ?? null;
}

// Picks 'fast' only when the turn is low-risk and self-contained; defaults to 'reasoning' whenever
// context is ambiguous, incomplete, policy/analysis/mutation-heavy, or multi-word Roman Hinglish.
// The branch order is the routing contract: changing it changes which model answers.
export function decideCopilotRoute(input: RoutingInput): RouteDecision {
  const decide = (route: ConverseRoute, reason: RouteReason, cue: string | null = null): RouteDecision => ({
    route,
    reason,
    cue,
  });
  if (!input.enabled) return decide('reasoning', 'disabled');

  const trimmed = input.text.trim();
  if (!trimmed) return decide('reasoning', 'blank_text');
  if (input.hasPendingProposals) return decide('reasoning', 'pending_proposal');
  if (input.selectedToolKinds.includes('propose')) return decide('reasoning', 'propose_tool');

  const words = trimmed.split(/\s+/).filter(Boolean);
  const hasDevanagari = DEVANAGARI_SCRIPT.test(trimmed);
  if (!hasDevanagari && words.length >= 2) {
    const cue = cueOf(ROMAN_HINGLISH_CUES, trimmed);
    if (cue) return decide('reasoning', 'roman_hinglish', cue);
  }

  const statedLookup = isStatedTextLookup(trimmed);
  const policy = cueOf(POLICY_OR_MEDICAL_CUES, trimmed);
  if (policy && !(statedLookup && STATED_LOOKUP_POLICY_WORDS.has(policy))) {
    return decide('reasoning', 'policy_or_medical', policy);
  }
  const analysis = cueOf(ANALYSIS_CUES, trimmed);
  if (analysis) return decide('reasoning', 'analysis', analysis);
  const ambiguous = cueOf(AMBIGUOUS_BROAD_CUES, trimmed);
  if (ambiguous) return decide('reasoning', 'ambiguous_broad', ambiguous);

  // Image craft and image edits create paid jobs and records, so they are mutations, not fast reads.
  if (input.page?.selection?.kind === 'generated_image') return decide('reasoning', 'selected_image_edit');
  const image = cueOf(IMAGE_CRAFT_CUES, trimmed);
  if (image && !(statedLookup || isImageViewLookup(trimmed))) return decide('reasoning', 'image_craft', image);
  const mutation = cueOf(MUTATION_CUES, trimmed);
  if (mutation) return decide('reasoning', 'mutation_verb', mutation);

  // Haiku only for one screened domain that has approved read-only tools. No detected domain, several
  // domains, or any other domain (publishing, calendar, billing, analytics, content) stays on Sonnet.
  if (input.domains.length === 0) return decide('reasoning', 'no_domain');
  if (input.domains.length >= 2) return decide('reasoning', 'multi_domain');
  const domain = input.domains[0] as ToolDomain;
  return FAST_READ_DOMAINS.includes(domain)
    ? decide('fast', 'approved_read_domain')
    : decide('reasoning', 'unapproved_domain');
}

export function chooseCopilotRoute(input: RoutingInput): ConverseRoute {
  return decideCopilotRoute(input).route;
}

// Never retries after streamed text deltas have been flushed to the owner, or on cancellation.
export function shouldRetryWithReasoning(
  currentRoute: ConverseRoute,
  error: unknown,
  streamedText: boolean,
  aborted: boolean,
): boolean {
  if (currentRoute !== 'fast' || streamedText || aborted) return false;
  return error instanceof LlmError && RETRYABLE_REASONS.has(error.reason);
}
