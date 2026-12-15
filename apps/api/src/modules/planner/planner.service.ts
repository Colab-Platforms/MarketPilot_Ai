import { Injectable } from '@nestjs/common';
import { ErrorCode, PLAN_POSTS_PER_WEEK, type Planner, type WorkspaceRole } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import { AiService } from '@/modules/ai';
import { BrandProfileService } from '@/modules/brand';
import { canApprove } from '@/modules/calendar';
import type { AuthPrincipal } from '@/modules/identity';
import { GENERATE_ROLES, ImageGenerationService } from '@/modules/studio';
import { PlanScanner } from './plan.scanner';

// Planning spends money and fills the approval queue, so it takes someone who can do both.
const canManage = (role: WorkspaceRole): boolean => GENERATE_ROLES.includes(role) && canApprove(role);

@Injectable()
export class PlannerService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly images: ImageGenerationService,
    private readonly profiles: BrandProfileService,
    private readonly scanner: PlanScanner,
  ) {}

  read(principal: AuthPrincipal): Promise<Planner> {
    return this.prisma.withTenant(principal.workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, principal.workspaceId);
      const [setting, latest, waiting] = await Promise.all([
        tx.plannerSetting.findUnique({ where: { brandId } }),
        tx.postPlan.findFirst({ where: { brandId }, orderBy: { createdAt: 'desc' }, include: { items: true } }),
        this.waiting(tx, brandId),
      ]);
      return {
        available: this.ai.available && this.images.available,
        enabled: setting?.enabled ?? false,
        canManage: canManage(principal.role),
        waiting,
        run: latest && {
          id: latest.id,
          status: latest.status,
          total: latest.items.length,
          drafted: latest.items.filter((i) => i.status === 'done').length,
          message: latest.message,
        },
      };
    });
  }

  // "Plan my week": turns weekly planning on and starts the first week. A second click while a
  // plan is open changes nothing.
  async planWeek(principal: AuthPrincipal): Promise<Planner> {
    this.assertCanManage(principal);
    if (!this.ai.available || !this.images.available) {
      throw new DomainError(ErrorCode.Conflict, 'Planning is not set up on this server', 409);
    }
    const { workspaceId, userId } = principal;
    await this.prisma.withTenant(workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, workspaceId);
      await this.save(tx, brandId, principal, true);
      if (await tx.postPlan.count({ where: { brandId, status: { in: ['queued', 'running'] } } })) return;
      if ((await this.waiting(tx, brandId)) >= PLAN_POSTS_PER_WEEK) {
        throw new DomainError(ErrorCode.Conflict, 'Approve or reject the drafts that are waiting first', 409);
      }
      await tx.postPlan.createMany({
        data: [{ workspaceId, brandId, requestedByUserId: userId }],
        skipDuplicates: true,
      });
    });
    this.scanner.wake();
    return this.read(principal);
  }

  async setEnabled(principal: AuthPrincipal, enabled: boolean): Promise<Planner> {
    this.assertCanManage(principal);
    await this.prisma.withTenant(principal.workspaceId, async (tx) => {
      await this.save(tx, await this.profiles.brandIdOf(tx, principal.workspaceId), principal, enabled);
    });
    return this.read(principal);
  }

  private async save(tx: TenantTx, brandId: string, principal: AuthPrincipal, enabled: boolean): Promise<void> {
    const data = { enabled, enabledByUserId: principal.userId };
    await tx.plannerSetting.upsert({
      where: { brandId },
      create: { brandId, workspaceId: principal.workspaceId, ...data },
      update: data,
    });
  }

  private waiting(tx: TenantTx, brandId: string): Promise<number> {
    return tx.post.count({
      where: { brandId, source: 'planner', approval: 'pending', deletedAt: null, scheduledAt: { gt: new Date() } },
    });
  }

  private assertCanManage(principal: AuthPrincipal): void {
    if (!canManage(principal.role)) {
      throw new DomainError(ErrorCode.Forbidden, 'Only an owner, admin or manager can plan posts', 403);
    }
  }
}
