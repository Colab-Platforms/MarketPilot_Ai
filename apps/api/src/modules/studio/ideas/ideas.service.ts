import { Injectable } from '@nestjs/common';
import type { DailyIdea as IdeaRow, IdeaBatch as BatchRow } from '@prisma/client';
import {
  ErrorCode,
  ideaPrefillSchema,
  ideaReasonTypeSchema,
  type DailyIdea,
  type IdeaKind,
  type IdeasResponse,
  type PostPrefill,
  upcomingOccasions,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { AiService } from '@/modules/ai';
import { BrandProfileService } from '@/modules/brand';
import type { AuthPrincipal } from '@/modules/identity';
import { GENERATE_ROLES } from '../images/image-generation.service';
import { dateAsDay, dayAsDate, localDay } from './idea-day';
import { IdeaScanner } from './idea.scanner';

const CAN_USE = new Set<string>(GENERATE_ROLES);
const REBUILD_ROLES = new Set(['owner', 'admin']);
const LOST = 'We could not write today’s ideas. They will be back tomorrow.';
// Matches the scanner: after this many claims a batch whose holder died is given up on.
const MAX_ATTEMPTS = 3;

type BatchWithIdeas = BatchRow & { ideas: IdeaRow[] };

// What the weekly planner needs of a post idea.
export interface PlanIdea {
  id: string;
  title: string;
  hook: string;
  reason: string;
  prefill: PostPrefill;
  // Set when the idea is about a dated occasion.
  occasionDate: string | null;
}

@Injectable()
export class IdeasService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly profiles: BrandProfileService,
    private readonly scanner: IdeaScanner,
  ) {}

  // Today's ideas of one kind. A missing batch is queued now (build on visit); the client polls.
  async today(principal: Pick<AuthPrincipal, 'workspaceId'>, kind: IdeaKind): Promise<IdeasResponse> {
    if (!this.ai.available) return { available: false, batch: null };
    const { workspaceId } = principal;
    const day = localDay();
    const read = () =>
      this.prisma.withTenant(workspaceId, async (tx) => {
        const brandId = await this.profiles.brandIdOf(tx, workspaceId);
        const batch = await tx.ideaBatch.findUnique({
          where: { brandId_day_kind: { brandId, day: dayAsDate(day), kind } },
          include: { ideas: { orderBy: { position: 'asc' } } },
        });
        return { brandId, batch };
      });

    const first = await read();
    let { batch } = first;
    if (!batch) {
      await this.scanner.queueFor(workspaceId, first.brandId, day);
      this.scanner.wake();
      ({ batch } = await read());
    }
    return { available: true, batch: batch ? present(batch) : null };
  }

  // Today's post ideas nobody has used or dismissed yet. Call after `today` says the batch is ready.
  async unusedPostIdeas(workspaceId: string): Promise<PlanIdea[]> {
    const day = localDay();
    const rows = await this.prisma.withTenant(workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, workspaceId);
      return tx.dailyIdea.findMany({
        where: { status: 'new', batch: { brandId, day: dayAsDate(day), kind: 'post' } },
        orderBy: { position: 'asc' },
      });
    });
    const occasions = upcomingOccasions(day, 14);
    return rows.flatMap((row) => planIdea(row, occasions) ?? []);
  }

  async postIdea(workspaceId: string, id: string): Promise<PlanIdea | null> {
    const row = await this.prisma.withTenant(workspaceId, (tx) => tx.dailyIdea.findUnique({ where: { id } }));
    return row ? planIdea(row, []) : null;
  }

  // The planner has started an image from this idea, so Create stops offering it as new.
  async markDrafted(workspaceId: string, id: string, generationId: string): Promise<void> {
    await this.prisma.withTenant(workspaceId, (tx) =>
      tx.dailyIdea.updateMany({ where: { id }, data: { status: 'used', usedAt: new Date(), generationId } }),
    );
  }

  // Puts today's failed batches back in the queue. Ready batches are left alone so used ideas stay.
  async rebuildFailed(principal: AuthPrincipal, kind: IdeaKind): Promise<{ requeued: number }> {
    if (!REBUILD_ROLES.has(principal.role)) throw new DomainError(ErrorCode.Forbidden, 'Only an owner or admin can rebuild ideas', 403);
    if (!this.ai.available) throw new DomainError(ErrorCode.Conflict, 'AI is not set up on this server', 409);
    const { count } = await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, principal.workspaceId);
      return tx.ideaBatch.updateMany({
        where: { brandId, kind, day: dayAsDate(localDay()), status: 'failed' },
        data: { status: 'queued', attempts: 0, leaseUntil: null, message: null, finishedAt: null },
      });
    });
    if (count > 0) this.scanner.wake();
    return { requeued: count };
  }

  async use(principal: AuthPrincipal, id: string): Promise<DailyIdea> {
    return this.mark(principal, id, 'used');
  }

  async dismiss(principal: AuthPrincipal, id: string): Promise<DailyIdea> {
    return this.mark(principal, id, 'dismissed');
  }

  private async mark(principal: AuthPrincipal, id: string, status: 'used' | 'dismissed'): Promise<DailyIdea> {
    if (!CAN_USE.has(principal.role)) throw new DomainError(ErrorCode.Forbidden, 'Your role cannot use ideas', 403);
    const row = await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      const found = await tx.dailyIdea.findUnique({ where: { id } });
      if (!found) throw new DomainError(ErrorCode.NotFound, 'This idea no longer exists', 404);
      // Using an idea twice is fine (the owner may make it again); it keeps its first time.
      return tx.dailyIdea.update({
        where: { id },
        data: { status, ...(status === 'used' && !found.usedAt && { usedAt: new Date() }) },
      });
    });
    const idea = presentIdea(row);
    if (!idea) throw new DomainError(ErrorCode.Conflict, 'This idea cannot be used', 409);
    return idea;
  }
}

function present(batch: BatchWithIdeas): NonNullable<IdeasResponse['batch']> {
  // A batch whose server died on its last attempt would otherwise look busy forever.
  const lost = batch.status === 'running' && batch.attempts >= MAX_ATTEMPTS && (batch.leaseUntil ?? new Date(0)) < new Date();
  return {
    kind: batch.kind,
    day: dateAsDay(batch.day),
    status: lost ? 'failed' : batch.status,
    message: lost ? LOST : batch.message,
    ideas: batch.ideas
      .filter((idea) => idea.status !== 'dismissed')
      .map(presentIdea)
      .filter((idea): idea is DailyIdea => idea !== null),
  };
}

function planIdea(row: IdeaRow, occasions: { id: string; date: string }[]): PlanIdea | null {
  const idea = presentIdea(row);
  if (!idea || idea.prefill.kind !== 'post') return null;
  const signal = (row.whyNow as { signalId?: unknown } | null)?.signalId;
  return {
    id: idea.id,
    title: idea.title,
    hook: idea.hook,
    reason: idea.whyNow.label,
    prefill: idea.prefill,
    occasionDate: occasions.find((o) => signal === `occasion-${o.id}`)?.date ?? null,
  };
}

// Stored JSON is re-checked on the way out; a row that no longer fits the contract is skipped.
function presentIdea(row: IdeaRow): DailyIdea | null {
  const prefill = ideaPrefillSchema.safeParse(row.prefill);
  const why = row.whyNow as { type?: unknown; label?: unknown } | null;
  const type = ideaReasonTypeSchema.safeParse(why?.type);
  if (!prefill.success || !type.success) return null;
  return {
    id: row.id,
    position: row.position,
    productId: row.productId,
    productName: row.productName,
    title: row.title,
    hook: row.hook,
    whyNow: { type: type.data, label: typeof why?.label === 'string' ? why.label : '' },
    format: row.format,
    prefill: prefill.data,
    status: row.status,
  };
}
