import {
  classifyLink,
  profileFieldValueSchemas,
  type ScanProfileField,
  type SocialProviderName,
} from '@marketpilot/contracts';
import { normalizeForMatch } from '../profile-extract/evidence';
import { SUSPICIOUS } from '../profile-extract/verify';
import type { AiProduct } from '../products-extract/verify-products';
import type { BusinessMatch, BusinessResearchInput, ResearchAnswer } from './business-research.task';

const MAX_OFFERINGS = 12;
const MIN_PHONE_DIGITS = 8;
const MAX_PHONE_DIGITS = 15;
const FIELD_ORDER: readonly { field: ScanProfileField; from: keyof ResearchAnswer }[] = [
  { field: 'description', from: 'description' },
  { field: 'contactPhone', from: 'phone' },
  { field: 'addressLine', from: 'addressLine' },
  { field: 'city', from: 'city' },
  { field: 'state', from: 'state' },
  { field: 'postalCode', from: 'postalCode' },
];

const sameUrl = (a: string, b: string) => a.replace(/\/+$/, '') === b.replace(/\/+$/, '');
const clip = (value: string, max: number) => value.replace(/\s+/g, ' ').trim().slice(0, max);

// "Sharma Sweets" matches "Sharma Sweets & Namkeen", not "Gupta Sweets".
function sameBusiness(brandName: string, foundName: string): boolean {
  const wanted = normalizeForMatch(brandName)
    .split(/[^\p{L}\p{N}]+/u)
    .filter((token) => token.length >= 3);
  if (wanted.length === 0) return false;
  const found = normalizeForMatch(foundName);
  return wanted.filter((token) => found.includes(token)).length * 2 >= wanted.length;
}

function inCity(answer: ResearchAnswer, city: string): boolean {
  const haystack = normalizeForMatch(`${answer.address} ${answer.addressLine} ${answer.city}`);
  return haystack.includes(normalizeForMatch(city));
}

function phoneOf(raw: string): string | null {
  const digits = raw.replace(/\D/g, '');
  return digits.length >= MIN_PHONE_DIGITS && digits.length <= MAX_PHONE_DIGITS ? clip(raw, 30) : null;
}

function verifySocial(answer: ResearchAnswer): { provider: SocialProviderName; url: string }[] {
  const seen = new Set<SocialProviderName>();
  const links: { provider: SocialProviderName; url: string }[] = [];
  for (const item of answer.socialLinks) {
    const kind = item.url.length <= 300 ? classifyLink(item.url) : null;
    // A bare host ("instagram.com") is a platform, not the business's page.
    if (kind?.kind !== 'social' || seen.has(kind.provider) || new URL(kind.url).pathname.length <= 1) continue;
    seen.add(kind.provider);
    links.push({ provider: kind.provider, url: kind.url });
  }
  return links;
}

function verifyOfferings(answer: ResearchAnswer, sources: readonly string[]): AiProduct[] {
  const seen = new Set<string>();
  const offerings: AiProduct[] = [];
  for (const item of answer.offerings) {
    const name = clip(item.name, 200);
    const description = clip(item.description, 500);
    const sourceUrl = sources.find((source) => sameUrl(source, item.sourceUrl));
    if (name.length < 3 || seen.has(name.toLowerCase()) || !sourceUrl) continue;
    if (SUSPICIOUS.test(name) || SUSPICIOUS.test(description)) continue;
    seen.add(name.toLowerCase());
    offerings.push({
      kind: item.type === 'service' ? 'service' : 'product',
      name,
      description: description || undefined,
      sourceUrl,
    });
    if (offerings.length >= MAX_OFFERINGS) break;
  }
  return offerings;
}

export interface VerifiedResearch {
  match: BusinessMatch | null;
  fields: { field: ScanProfileField; value: string }[];
  social: { provider: SocialProviderName; url: string }[];
  offerings: AiProduct[];
}

const NOT_FOUND: VerifiedResearch = { match: null, fields: [], social: [], offerings: [] };

// The model's answer is a claim, not a fact. It counts only if the page it cites was really
// returned by the search, it names the business the owner typed (in their city), and each
// value passes the same rules as a manual edit. Anything else is dropped, never repaired.
export function verifyResearch(
  answer: ResearchAnswer,
  sources: readonly string[],
  input: BusinessResearchInput,
): VerifiedResearch {
  const sourceUrl = sources.find((source) => sameUrl(source, answer.sourceUrl));
  if (!answer.found || !sourceUrl || !sameBusiness(input.brandName, answer.name)) return NOT_FOUND;
  if (input.city && !inCity(answer, input.city)) return NOT_FOUND;

  const fields: VerifiedResearch['fields'] = [];
  for (const { field, from } of FIELD_ORDER) {
    const raw = typeof answer[from] === 'string' ? (answer[from] as string) : '';
    const value = field === 'contactPhone' ? phoneOf(raw) : clip(raw, 600);
    if (!value || input.existing[field] || SUSPICIOUS.test(value)) continue;
    const parsed = profileFieldValueSchemas[field].safeParse(value);
    if (parsed.success) fields.push({ field, value: parsed.data });
  }

  return {
    match: { name: clip(answer.name, 120), address: clip(answer.address, 240) || null, sourceUrl },
    fields,
    social: verifySocial(answer),
    offerings: verifyOfferings(answer, sources),
  };
}
