import { z } from 'zod';
import type { ScanProfileField, SocialProviderName } from '@marketpilot/contracts';
import type { LlmPort, LlmUsage, WebSearchEngine } from '@/infra/llm-providers';
import type { AiProduct } from '../products-extract/verify-products';
import { RESEARCH_SCHEMA, RESEARCH_SYSTEM_PROMPT, RESEARCH_PROMPT_VERSION, researchQuery } from './research-prompt';
import { verifyResearch } from './verify-research';

const RESULTS_PER_SEARCH = 10;

export interface BusinessResearchInput {
  brandName: string;
  city: string | null;
  // Profile values the owner already has; the research never proposes over them.
  existing: Partial<Record<ScanProfileField, string | null>>;
}

export interface BusinessMatch {
  name: string;
  address: string | null;
  sourceUrl: string;
}

export interface BusinessResearchResult {
  // Null when the search did not clearly find this business.
  match: BusinessMatch | null;
  fields: { field: ScanProfileField; value: string }[];
  social: { provider: SocialProviderName; url: string }[];
  offerings: AiProduct[];
  sources: string[];
  usage: LlmUsage;
  promptVersion: string;
}

const answerSchema = z.object({
  found: z.boolean().catch(false),
  name: z.string().catch(''),
  address: z.string().catch(''),
  sourceUrl: z.string().catch(''),
  description: z.string().catch(''),
  phone: z.string().catch(''),
  addressLine: z.string().catch(''),
  city: z.string().catch(''),
  state: z.string().catch(''),
  postalCode: z.string().catch(''),
  socialLinks: z.array(z.object({ provider: z.string(), url: z.string() })).catch([]),
  offerings: z
    .array(z.object({ type: z.string(), name: z.string(), description: z.string(), sourceUrl: z.string() }))
    .catch([]),
});
export type ResearchAnswer = z.infer<typeof answerSchema>;

// One web search for a business with no website (ADR 0007). Only the public business name and
// city go in. The answer is a claim: it is checked against what the search actually returned.
export async function researchBusiness(
  llm: LlmPort,
  settings: { model: string; engine: WebSearchEngine },
  input: BusinessResearchInput,
): Promise<BusinessResearchResult> {
  const response = await llm.generateStructured({
    task: 'business.research',
    model: settings.model,
    system: RESEARCH_SYSTEM_PROMPT,
    user: researchQuery(input),
    schemaName: 'business_research',
    jsonSchema: RESEARCH_SCHEMA,
    maxOutputTokens: 3_000,
    timeoutMs: 90_000,
    webSearch: { maxResults: RESULTS_PER_SEARCH, engine: settings.engine },
  });
  const parsed = answerSchema.safeParse(response.data);
  const verified = parsed.success
    ? verifyResearch(parsed.data, response.sources, input)
    : { match: null, fields: [], social: [], offerings: [] };
  return { ...verified, sources: response.sources, usage: response.usage, promptVersion: RESEARCH_PROMPT_VERSION };
}
