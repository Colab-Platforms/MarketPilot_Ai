import type { Prisma } from '@prisma/client';
import type { TenantTx } from '@/infra/prisma';

export type MemoryEventType =
  | 'image.rated'
  | 'image.starred'
  | 'reel.idea_chosen'
  | 'content.reviewed'
  | 'preference.kept'
  | 'preference.removed';

export type MemorySubjectType = 'asset' | 'reel_idea' | 'content' | 'preference';

export interface MemoryEventInput {
  brandId: string;
  actorUserId: string | null;
  type: MemoryEventType;
  subjectType: MemorySubjectType;
  subjectId: string | null;
  payload: Prisma.InputJsonObject;
}

// Episodic memory is append-only (ADR 0014): this is the only write to `memory_event`.
export async function recordEvent(tx: TenantTx, workspaceId: string, event: MemoryEventInput): Promise<void> {
  await tx.memoryEvent.create({ data: { workspaceId, ...event } });
}

// Several events can describe one subject (a person changing their mind); only the newest
// per subject and actor is that person's current view. Rows must be newest first.
export function latestPerSubject<T extends { subjectId: string | null; actorUserId: string | null }>(rows: T[]): T[] {
  const seen = new Set<string>();
  return rows.filter((row) => {
    const key = `${row.subjectId ?? ''}:${row.actorUserId ?? ''}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}
