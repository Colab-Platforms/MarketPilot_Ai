import type { MemoryPreference, Prisma, RecordStatus } from '@prisma/client';
import type { LearnedPreference } from '@marketpilot/contracts';
import type { TenantTx } from '@/infra/prisma';

// Learned and not removed: these shape new output. `candidate` is learning, `verified` was kept.
export const APPLIED_STATUSES: RecordStatus[] = ['candidate', 'verified'];

export type GuidanceScope = 'image' | 'text';

function guidanceOf(value: Prisma.JsonValue): string | null {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return null;
  return typeof value.guidance === 'string' ? value.guidance : null;
}

function evidenceOf(value: Prisma.JsonValue): { supporting: number; window: number } {
  const record = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  const count = (n: unknown) => (typeof n === 'number' && Number.isInteger(n) && n >= 0 ? n : 0);
  return { supporting: count(record.supporting), window: count(record.window) };
}

// "image.too_busy" shapes images; "text.caption.shortened" shapes captions.
export function appliesTo(key: string): string {
  if (key.startsWith('image.')) return 'Images';
  const kind = key.split('.')[1] ?? 'text';
  const noun = `${kind.replace(/_/g, ' ')}s`;
  return noun.charAt(0).toUpperCase() + noun.slice(1);
}

// The prompt lines a task of this scope must follow, in a stable order so prompts cache well.
export async function appliedGuidance(tx: TenantTx, brandId: string, scope: GuidanceScope): Promise<string[]> {
  const rows = await tx.memoryPreference.findMany({
    where: { brandId, sourceType: 'feedback', status: { in: APPLIED_STATUSES }, key: { startsWith: `${scope}.` } },
    orderBy: { key: 'asc' },
    select: { value: true },
  });
  return rows.flatMap((row) => guidanceOf(row.value) ?? []);
}

export function toLearnedPreference(row: MemoryPreference): LearnedPreference {
  return {
    id: row.id,
    appliesTo: appliesTo(row.key),
    guidance: guidanceOf(row.value) ?? '',
    status: row.status === 'verified' ? 'kept' : 'learning',
    ...evidenceOf(row.evidence),
    updatedAt: row.updatedAt.toISOString(),
  };
}
