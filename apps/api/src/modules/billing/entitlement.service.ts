import { Injectable } from '@nestjs/common';
import { ErrorCode, type PlanEntitlements } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import { planOf } from './plans';
import { SubscriptionService } from './subscription.service';

const planLimit = (message: string): DomainError => new DomainError(ErrorCode.PlanLimitReached, message, 403);

export async function scheduledPostsSince(tx: TenantTx, workspaceId: string, since: Date): Promise<number> {
  const rows = await tx.postEvent.findMany({
    where: { workspaceId, type: 'scheduled', createdAt: { gte: since } },
    distinct: ['postId'],
    select: { postId: true },
  });
  return rows.length;
}

// Plan rules that are not credits. Callers ask here; nobody else reads a plan's limits.
@Injectable()
export class EntitlementService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly subscriptions: SubscriptionService,
  ) {}

  async of(workspaceId: string): Promise<PlanEntitlements> {
    const sub = await this.prisma.withTenant(workspaceId, (tx) => this.subscriptions.current(tx, workspaceId));
    return planOf(sub.planCode).entitlements;
  }

  async assertAiCaptions(workspaceId: string): Promise<void> {
    if (!(await this.of(workspaceId)).aiCaptions) {
      throw planLimit('AI captions are on the Starter and Growth plans. Upgrade to use them');
    }
  }

  async assertVideoGeneration(tx: TenantTx, workspaceId: string): Promise<void> {
    const sub = await this.subscriptions.current(tx, workspaceId);
    if (!planOf(sub.planCode).entitlements.videoGeneration) {
      throw planLimit('Video generation is on the Starter and Growth plans. Upgrade to use it');
    }
  }

  async assertLeadBot(workspaceId: string): Promise<void> {
    if (!(await this.of(workspaceId)).leadBot) {
      throw planLimit('The lead bot is on the Growth plan. Upgrade to use it');
    }
  }

  async competitorLimit(workspaceId: string): Promise<number> {
    return (await this.of(workspaceId)).competitors;
  }

  async assertCompetitorSlot(workspaceId: string, listed: number): Promise<void> {
    const limit = await this.competitorLimit(workspaceId);
    if (listed >= limit) throw planLimit(`Your plan tracks up to ${limit} competitor${limit === 1 ? '' : 's'}. Upgrade to track more`);
  }

  // Free plans get a few posts published a month. Only putting a new post on the calendar counts; moving one does not.
  async assertCanSchedule(tx: TenantTx, workspaceId: string): Promise<void> {
    const sub = await this.subscriptions.current(tx, workspaceId);
    const limit = planOf(sub.planCode).entitlements.scheduledPostsPerMonth;
    if (limit === null) return;
    const used = await scheduledPostsSince(tx, workspaceId, sub.periodStart);
    if (used >= limit) throw planLimit(`Your plan schedules ${limit} posts a month. Upgrade to schedule more`);
  }

  // Free plans get one batch of ideas, not a new one every day.
  async mayQueueIdeas(workspaceId: string, hasEarlierBatch: boolean): Promise<boolean> {
    const mode = (await this.of(workspaceId)).dailyIdeas;
    return mode === 'daily' || !hasEarlierBatch;
  }
}
