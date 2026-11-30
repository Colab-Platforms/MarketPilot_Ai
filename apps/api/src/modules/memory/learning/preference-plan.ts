import type { RecordStatus } from '@prisma/client';
import type { LearnedRule } from './learning-rules';

export interface ExistingPreference {
  id: string;
  key: string;
  status: RecordStatus;
}

export type PreferenceChange =
  | { op: 'create'; rule: LearnedRule }
  // `verified` stays verified: the owner kept it, so fresh evidence only updates the numbers.
  | { op: 'refresh'; id: string; rule: LearnedRule; status: 'candidate' | 'verified' }
  | { op: 'stale'; id: string };

// How the newest evidence changes the stored preferences of one scope (all keys starting
// with `scope`). The owner's decisions win: a removed preference never returns, and a kept
// one is never retired by fading evidence.
export function planPreferences(scope: string, existing: ExistingPreference[], rules: LearnedRule[]): PreferenceChange[] {
  const inScope = existing.filter((p) => p.key.startsWith(scope));
  const byKey = new Map(inScope.map((p) => [p.key, p]));
  const changes: PreferenceChange[] = [];

  for (const rule of rules) {
    const found = byKey.get(rule.key);
    if (!found) changes.push({ op: 'create', rule });
    else if (found.status === 'verified') changes.push({ op: 'refresh', id: found.id, rule, status: 'verified' });
    else if (found.status !== 'rejected') changes.push({ op: 'refresh', id: found.id, rule, status: 'candidate' });
  }

  const supported = new Set(rules.map((r) => r.key));
  for (const preference of inScope) {
    if (preference.status === 'candidate' && !supported.has(preference.key)) changes.push({ op: 'stale', id: preference.id });
  }
  return changes;
}
