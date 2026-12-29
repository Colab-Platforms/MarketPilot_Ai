import { Injectable } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import {
  ErrorCode,
  strategyDocumentSchema,
  strategyIntakeSchema,
  type ApproveStrategy,
  type BrandStrategy,
  type EditStrategy,
  type StrategyIntake,
  type StrategyIntakeResponse,
  type StrategyResponse,
} from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService } from '@/infra/prisma';
import { AiService } from '@/modules/ai';
import { EntitlementService } from '@/modules/billing';
import { BrandProfileService } from '@/modules/brand';
import type { AuthPrincipal } from '@/modules/identity';
import { MemoryService, StrategyStore, type StrategyRow } from '@/modules/memory';
import { IdeasService } from '@/modules/studio';
import { prefillIntake, profileValuesOf } from './intake-prefill';
import { StrategyRuleError, applyEdit, creditsOf, planLimits } from './plan-content';
import { StrategyScanner } from './strategy.scanner';

const MANAGE_ROLES = new Set(['owner', 'admin']);
// The first build and three rebuilds. Building costs the owner nothing, so it is capped.
const BUILDS_PER_PERIOD = 4;
const BUILD_PERIOD_MS = 30 * 24 * 60 * 60_000;

const STALE = 'This strategy changed since you opened it. Reload and try again';

@Injectable()
export class StrategyService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly profiles: BrandProfileService,
    private readonly memory: MemoryService,
    private readonly store: StrategyStore,
    private readonly entitlements: EntitlementService,
    private readonly ideas: IdeasService,
    private readonly scanner: StrategyScanner,
  ) {}

  async view(principal: AuthPrincipal): Promise<StrategyResponse> {
    const { brandId, creator } = await this.brandOf(principal.workspaceId);
    const [{ approved, open }, plan] = await Promise.all([
      this.store.current(principal.workspaceId, brandId),
      this.entitlements.of(principal.workspaceId),
    ]);
    return {
      // Creator accounts come later: reels need a product today.
      available: this.ai.available && !creator,
      canManage: MANAGE_ROLES.has(principal.role),
      monthlyCredits: plan.monthlyCredits || null,
      reelsIncluded: plan.videoGeneration,
      approved: approved ? present(approved) : null,
      draft: open ? present(open) : null,
    };
  }

  async intake(principal: AuthPrincipal): Promise<StrategyIntakeResponse> {
    const { brandId } = await this.brandOf(principal.workspaceId);
    const [profile, { approved, open }] = await Promise.all([
      this.prisma.withTenant(principal.workspaceId, (tx) => this.profiles.read(tx, principal.workspaceId)),
      this.store.current(principal.workspaceId, brandId),
    ]);
    return { brandName: profile.brand.name, intake: prefillIntake(profile, (open ?? approved)?.intake) };
  }

  async build(principal: AuthPrincipal, intake: StrategyIntake, idempotencyKey: string): Promise<StrategyResponse> {
    this.assertCanManage(principal);
    const { workspaceId } = principal;
    const { brandId, creator } = await this.brandOf(workspaceId);
    if (!this.ai.available) throw new DomainError(ErrorCode.Conflict, 'AI is not set up on this server', 409);
    if (creator) throw new DomainError(ErrorCode.Forbidden, 'Content strategy is for business accounts for now', 403);
    if (await this.store.findByKey(workspaceId, idempotencyKey)) return this.view(principal);
    const built = await this.store.builtSince(workspaceId, brandId, new Date(Date.now() - BUILD_PERIOD_MS));
    if (built >= BUILDS_PER_PERIOD) {
      throw new DomainError(ErrorCode.PlanLimitReached, 'You can rebuild your strategy 3 times a month. You can still edit it', 403);
    }

    await this.prisma.withTenant(workspaceId, (tx) =>
      this.profiles.update(tx, { workspaceId, userId: principal.userId }, profileValuesOf(intake)),
    );
    await this.memory.syncEntities(workspaceId, brandId);
    await this.store.startBuild(workspaceId, {
      brandId,
      userId: principal.userId,
      idempotencyKey,
      intake: intake as unknown as Prisma.InputJsonValue,
    });
    this.scanner.wake();
    return this.view(principal);
  }

  // Makes an editable copy of the approved strategy; the approved one stays in force meanwhile.
  async revise(principal: AuthPrincipal): Promise<StrategyResponse> {
    this.assertCanManage(principal);
    const { brandId } = await this.brandOf(principal.workspaceId);
    const { approved, open } = await this.store.current(principal.workspaceId, brandId);
    if (!approved) throw new DomainError(ErrorCode.NotFound, 'There is no approved strategy yet', 404);
    if (open?.status !== 'draft') await this.store.copyApproved(principal.workspaceId, approved, principal.userId);
    return this.view(principal);
  }

  async edit(principal: AuthPrincipal, id: string, input: EditStrategy): Promise<StrategyResponse> {
    this.assertCanManage(principal);
    const { workspaceId } = principal;
    const row = await this.draftOf(workspaceId, id, input.revision);
    const [plan, brand] = await Promise.all([this.entitlements.of(workspaceId), this.memory.ideaContext(workspaceId, row.brandId)]);
    const intake = strategyIntakeSchema.parse(row.intake);
    const limits = planLimits({
      postsPerWeek: intake.postsPerWeek,
      monthlyCredits: plan.monthlyCredits || null,
      reelsIncluded: plan.videoGeneration,
      hasProducts: brand.offerings.length > 0,
    });
    // A plan with video but too few credits for one reel may still be edited upwards; spending is what stops it.
    if (plan.videoGeneration && limits.hasProducts && limits.reelsPerMonth === 0) limits.reelsPerMonth = 1;
    let document;
    try {
      document = applyEdit(strategyDocumentSchema.parse(row.document), input, intake, limits);
    } catch (error) {
      if (!(error instanceof StrategyRuleError)) throw error;
      throw new DomainError(ErrorCode.Validation, error.message, 400);
    }
    const saved = await this.store.saveDraft(
      workspaceId,
      id,
      input.revision,
      document as unknown as Prisma.InputJsonValue,
      creditsOf(document.pillars),
    );
    if (!saved) throw new DomainError(ErrorCode.Conflict, STALE, 409);
    return this.view(principal);
  }

  async approve(principal: AuthPrincipal, id: string, input: ApproveStrategy): Promise<StrategyResponse> {
    this.assertCanManage(principal);
    if (!(await this.store.approve(principal.workspaceId, id, input.revision, principal.userId))) {
      throw new DomainError(ErrorCode.Conflict, STALE, 409);
    }
    await this.ideas.refreshToday(principal.workspaceId);
    return this.view(principal);
  }

  private async draftOf(workspaceId: string, id: string, revision: number): Promise<StrategyRow> {
    const row = await this.store.find(workspaceId, id);
    if (!row) throw new DomainError(ErrorCode.NotFound, 'That strategy was not found', 404);
    if (row.status !== 'draft' || row.revision !== revision) throw new DomainError(ErrorCode.Conflict, STALE, 409);
    return row;
  }

  private brandOf(workspaceId: string): Promise<{ brandId: string; creator: boolean }> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const brandId = await this.profiles.brandIdOf(tx, workspaceId);
      const workspace = await tx.workspace.findUniqueOrThrow({ where: { id: workspaceId }, select: { accountType: true } });
      return { brandId, creator: workspace.accountType === 'creator' };
    });
  }

  private assertCanManage(principal: AuthPrincipal): void {
    if (!MANAGE_ROLES.has(principal.role)) {
      throw new DomainError(ErrorCode.Forbidden, 'Only an owner or admin can change the content strategy', 403);
    }
  }
}

function present(row: StrategyRow): BrandStrategy {
  const document = strategyDocumentSchema.safeParse(row.document);
  return {
    id: row.id,
    version: row.version,
    revision: row.revision,
    // `superseded` rows are never presented; the store does not return them.
    status: row.status,
    message: row.message,
    document: document.success ? document.data : null,
    estimatedCredits: row.estimatedCredits,
    approvedAt: row.approvedAt?.toISOString() ?? null,
    createdAt: row.createdAt.toISOString(),
  };
}
