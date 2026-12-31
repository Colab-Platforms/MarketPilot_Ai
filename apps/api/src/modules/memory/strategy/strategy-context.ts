import {
  PILLAR_CATEGORY_INFO,
  isPillarRunning,
  strategyDocumentSchema,
  strategyIntakeSchema,
  type Pillar,
} from '@marketpilot/contracts';
import type { TenantTx } from '@/infra/prisma';
import type { ContextFact } from '../knowledge/context/assemble';

// The approved strategy as generation tasks use it: only the pillars that can run.
export interface ActiveStrategy {
  version: number;
  pillars: Pillar[];
  postingDays: number[];
  messaging: { voice: string; storytelling: string; callToAction: string };
  creativeDirection: string;
  // Real customer words the owner supplied; the only source for testimonial content.
  reviews: string;
}

export async function readActiveStrategy(tx: TenantTx, brandId: string): Promise<ActiveStrategy | null> {
  const row = await tx.brandStrategy.findFirst({
    where: { brandId, status: 'approved' },
    select: { version: true, document: true, intake: true },
  });
  const document = strategyDocumentSchema.safeParse(row?.document);
  if (!row || !document.success) return null;
  const pillars = document.data.pillars.filter(isPillarRunning);
  return {
    version: row.version,
    pillars,
    postingDays: document.data.postingDays,
    messaging: document.data.messaging,
    creativeDirection: document.data.creativeDirection,
    reviews: strategyIntakeSchema.shape.reviews.catch('').parse((row.intake as { reviews?: unknown } | null)?.reviews),
  };
}

// The short form carried in every brand context (chat, captions, hashtags, ideas, reels). Kept small:
// chat input is most of its cost.
export function strategyFacts(strategy: ActiveStrategy | null): ContextFact[] {
  if (!strategy) return [];
  const pillars = strategy.pillars.map((p) => `${p.name} (${PILLAR_CATEGORY_INFO[p.category].label}: ${p.themes.slice(0, 3).join(', ')})`).join('; ');
  return [
    {
      key: 'strategy.pillars',
      label: 'Content pillars of the approved strategy (follow unless the owner asks for something else)',
      value: pillars,
    },
    {
      key: 'strategy.messaging',
      label: 'Messaging approach of the strategy',
      value: `${strategy.messaging.voice} ${strategy.messaging.storytelling} Call to action: ${strategy.messaging.callToAction}`,
    },
  ];
}
