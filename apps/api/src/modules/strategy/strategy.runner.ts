import { Injectable, Logger } from '@nestjs/common';
import type { Prisma } from '@prisma/client';
import { DEFAULT_LOCALE, strategyIntakeSchema, toLocale, type Locale } from '@marketpilot/contracts';
import { PrismaService } from '@/infra/prisma';
import { AiService, type StrategyInput } from '@/modules/ai';
import { EntitlementService } from '@/modules/billing';
import { MemoryService, StrategyStore, type StrategyRow } from '@/modules/memory';
import { StrategyRuleError, buildDocument, creditsOf, planLimits, stageOf } from './plan-content';

const CONTEXT_TOKENS = 2_000;
const OBJECTIVE = 'Content strategy: what the business sells, who buys it, how it is different, its brand voice and goals';
const FAILED = 'We could not build your strategy. Try again.';

// Writes one draft (docs/CONTENT_STRATEGY.md). Called by the scanner after it has claimed the row.
@Injectable()
export class StrategyRunner {
  private readonly logger = new Logger(StrategyRunner.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly memory: MemoryService,
    private readonly store: StrategyStore,
    private readonly entitlements: EntitlementService,
  ) {}

  async run(row: StrategyRow): Promise<void> {
    try {
      const intake = strategyIntakeSchema.parse(row.intake);
      const [context, brand, plan] = await Promise.all([
        this.memory.buildContext(row.workspaceId, row.brandId, {
          objective: OBJECTIVE,
          budgetTokens: CONTEXT_TOKENS,
          withStrategy: false,
        }),
        this.memory.ideaContext(row.workspaceId, row.brandId),
        this.entitlements.of(row.workspaceId),
      ]);
      const limits = planLimits({
        postsPerWeek: intake.postsPerWeek,
        monthlyCredits: plan.monthlyCredits || null,
        reelsIncluded: plan.videoGeneration,
        hasProducts: brand.offerings.length > 0,
      });
      const competitors = brand.competitors.map(({ name, positioning, priceRange }) => ({ name, positioning, priceRange }));
      const input: StrategyInput = {
        brandName: brand.brandName,
        contextText: context.text,
        competitors,
        intake,
        stage: stageOf(intake),
        limits,
        displayLanguage: await this.localeOf(row.workspaceId, row.createdByUserId),
      };

      // One retry when the answer breaks a rule code cannot repair.
      let result = await this.ai.writeStrategy(input);
      let document;
      try {
        document = buildDocument(result.answer, { intake, limits, competitors });
      } catch (error) {
        if (!(error instanceof StrategyRuleError)) throw error;
        result = await this.ai.writeStrategy(input);
        document = buildDocument(result.answer, { intake, limits, competitors });
      }

      await this.store.complete(row, {
        document: document as unknown as Prisma.InputJsonValue,
        estimatedCredits: creditsOf(document.pillars),
        model: result.usage.model,
        promptVersion: result.promptVersion,
        costUsd: result.usage.costUsd,
      });
    } catch (error) {
      this.logger.warn(`Strategy ${row.id} failed (${error instanceof Error ? error.message : 'unknown'})`);
      await this.store.fail(row, FAILED);
    }
  }

  private async localeOf(workspaceId: string, userId: string): Promise<Locale> {
    const member = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.membership.findFirst({ where: { workspaceId, userId }, select: { user: { select: { locale: true } } } }),
    );
    return member ? toLocale(member.user.locale) : DEFAULT_LOCALE;
  }
}
