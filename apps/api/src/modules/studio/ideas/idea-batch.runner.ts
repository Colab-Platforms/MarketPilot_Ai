import { Injectable, Logger } from '@nestjs/common';
import type { IdeaBatch as BatchRow, Prisma } from '@prisma/client';
import { DAILY_IDEAS_PER_KIND, DEFAULT_LOCALE, toLocale, type IdeaKind, type IdeaPrefill, type Locale } from '@marketpilot/contracts';
import { PrismaService } from '@/infra/prisma';
import { AiService, type DailyIdeaDraft, type IdeaSlot } from '@/modules/ai';
import { MemoryService, type IdeaContext, type IdeaOffering } from '@/modules/memory';
import { ReelTrendService } from '../reels/reel-trend.service';
import { dateAsDay, dayAsDate, daysAgo } from './idea-day';
import { buildSignals } from './idea-signals';
import { pickOfferings, type OfferingHistory } from './slot-picker';

const HISTORY_DAYS = 14;
const FAILED = 'We could not write today’s ideas. They will be back tomorrow.';

interface History extends OfferingHistory {
  recentTitles: string[];
  usedTitles: string[];
}

// Builds one batch: 4 ideas for one brand, day and kind (docs/DAILY_IDEAS.md). Called by the
// scanner after it has claimed the batch with a lease.
@Injectable()
export class IdeaBatchRunner {
  private readonly logger = new Logger(IdeaBatchRunner.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly ai: AiService,
    private readonly memory: MemoryService,
    private readonly trends: ReelTrendService,
  ) {}

  async build(batch: BatchRow): Promise<void> {
    const today = dateAsDay(batch.day);
    try {
      const scoped = batch.productIds.length > 0;
      const context = await this.memory.ideaContext(batch.workspaceId, batch.brandId, { productIds: batch.productIds });
      const history = await this.history(batch, today);
      const offerings = pickOfferings(context.offerings, history, today, DAILY_IDEAS_PER_KIND);
      // A selection of products gets ideas only for those products, never brand-wide ones to fill the gap.
      if (scoped && offerings.length === 0) throw new Error('None of the selected products is in stock');
      const slotCount = scoped ? offerings.length : DAILY_IDEAS_PER_KIND;
      const slots: IdeaSlot[] = Array.from({ length: slotCount }, (_, i) => ({
        position: i + 1,
        offering: offerings[i] ? offeringFacts(offerings[i]) : null,
      }));
      const trends = await this.trends.trendsFor(context);
      const signals = buildSignals({ today, trends, competitors: context.competitors });
      const input = {
        kind: batch.kind,
        brandName: context.brandName,
        contextText: context.contextText,
        today,
        language: context.defaultLanguage,
        displayLanguage: await this.ownerLocale(batch.workspaceId),
        slots,
        signals,
        recentTitles: history.recentTitles,
        usedTitles: history.usedTitles,
      };

      // One retry when the model drops ideas (an invented reason, a missing slot).
      let result = await this.ai.writeDailyIdeas(input);
      let usage = [result.usage];
      if (result.ideas.length < slots.length) {
        const retry = await this.ai.writeDailyIdeas(input);
        usage = [...usage, retry.usage];
        if (retry.ideas.length > result.ideas.length) result = retry;
      }
      if (result.ideas.length === 0) throw new Error('No usable ideas');

      await this.save(batch, context, offerings, result.ideas, {
        inputs: {
          offerings: offerings.map((o) => o.id),
          signals: signals.map((s) => s.id),
          trendCount: trends.length,
        },
        model: usage[0]!.model,
        promptVersion: result.promptVersion,
        promptTokens: usage.reduce((sum, u) => sum + u.promptTokens, 0),
        completionTokens: usage.reduce((sum, u) => sum + u.completionTokens, 0),
        costUsd: usage.every((u) => u.costUsd === null) ? null : usage.reduce((sum, u) => sum + (u.costUsd ?? 0), 0),
      });
    } catch (error) {
      this.logger.warn(`Ideas batch ${batch.id} failed (${error instanceof Error ? error.message : 'unknown'})`);
      await this.prisma.withTenant(batch.workspaceId, (tx) =>
        tx.ideaBatch.update({
          where: { id: batch.id },
          data: { status: 'failed', message: FAILED, leaseUntil: null, finishedAt: new Date() },
        }),
      );
    }
  }

  // Ideas are shared by everyone in the workspace, so the cards follow the owner's app language.
  private async ownerLocale(workspaceId: string): Promise<Locale> {
    const owner = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.membership.findFirst({
        where: { workspaceId, role: 'owner' },
        orderBy: { createdAt: 'asc' },
        select: { user: { select: { locale: true } } },
      }),
    );
    return owner ? toLocale(owner.user.locale) : DEFAULT_LOCALE;
  }

  private async history(batch: BatchRow, today: string): Promise<History> {
    const rows = await this.prisma.withTenant(batch.workspaceId, (tx) =>
      tx.ideaBatch.findMany({
        where: { brandId: batch.brandId, day: { gte: dayAsDate(daysAgo(today, HISTORY_DAYS)) }, id: { not: batch.id } },
        include: { ideas: { select: { title: true, productId: true, status: true } } },
      }),
    );
    const lastShown = new Map<string, string>();
    const todayOther = new Set<string>();
    const recentTitles: string[] = [];
    const usedTitles: string[] = [];
    for (const row of rows) {
      const day = dateAsDay(row.day);
      for (const idea of row.ideas) {
        if (row.kind === batch.kind) recentTitles.push(idea.title);
        if (idea.status === 'used') usedTitles.push(idea.title);
        if (!idea.productId) continue;
        const seen = lastShown.get(idea.productId);
        if (!seen || seen < day) lastShown.set(idea.productId, day);
        if (day === today && row.kind !== batch.kind) todayOther.add(idea.productId);
      }
    }
    return { lastShown, todayOther, recentTitles, usedTitles: usedTitles.slice(0, 8) };
  }

  private async save(
    batch: BatchRow,
    context: IdeaContext,
    offerings: IdeaOffering[],
    ideas: DailyIdeaDraft[],
    record: Omit<Prisma.IdeaBatchUpdateInput, 'status'>,
  ): Promise<void> {
    await this.prisma.withTenant(batch.workspaceId, async (tx) => {
      await tx.dailyIdea.deleteMany({ where: { batchId: batch.id } });
      await tx.dailyIdea.createMany({
        data: ideas.map((idea) => {
          const offering = offerings[idea.position - 1] ?? null;
          return {
            workspaceId: batch.workspaceId,
            batchId: batch.id,
            position: idea.position,
            // The columns keep their names; they hold a service as well (see contracts/offering).
            productId: offering?.id ?? null,
            productName: offering?.name ?? null,
            title: idea.title,
            hook: idea.hook,
            whyNow: { type: idea.reason.type, label: idea.reason.label, signalId: idea.reason.signalId },
            format: idea.format,
            prefill: prefillOf(batch.kind, idea, offering?.id ?? null, context) as Prisma.InputJsonValue,
          };
        }),
      });
      await tx.ideaBatch.update({
        where: { id: batch.id },
        data: { ...record, status: 'ready', message: null, leaseUntil: null, finishedAt: new Date() },
      });
    });
  }
}

function offeringFacts({ kind, name, category, description, price }: IdeaOffering): IdeaSlot['offering'] {
  return { kind, name, category, description, price };
}

// What "Use" fills in the Create settings for this idea.
function prefillOf(kind: IdeaKind, idea: DailyIdeaDraft, productId: string | null, context: IdeaContext): IdeaPrefill {
  if (kind === 'post') {
    return { kind, brief: idea.brief, headline: idea.headline, design: idea.design, format: idea.shape, productId };
  }
  return {
    kind,
    goal: idea.goal,
    lengthSeconds: idea.seconds,
    language: context.defaultLanguage,
    notes: `${idea.title}. ${idea.brief}`,
    productId,
  };
}
