import { Injectable, Logger } from '@nestjs/common';
import type { IdeaBatch as BatchRow, Prisma } from '@prisma/client';
import { CAROUSEL_DEFAULT_SLIDES, DAILY_IDEAS_PER_KIND, DEFAULT_LOCALE, PILLAR_CATEGORY_INFO, toLocale, type IdeaKind, type IdeaPrefill, type Locale } from '@marketpilot/contracts';
import { PrismaService } from '@/infra/prisma';
import { AiService, type DailyIdeaDraft, type IdeaSlot } from '@/modules/ai';
import { MemoryService, type IdeaContext, type IdeaOffering } from '@/modules/memory';
import { ReelTrendService } from '../reels/reel-trend.service';
import { dateAsDay, dayAsDate, daysAgo } from './idea-day';
import { buildSignals } from './idea-signals';
import { isPlanScope } from './idea-scope';
import { pickOfferings, type OfferingHistory } from './slot-picker';
import { pillarSlots, type PillarSlot } from './strategy-slots';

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
    if (isPlanScope(batch.scope)) return this.buildPlanBatch(batch);
    const today = dateAsDay(batch.day);
    try {
      const scoped = batch.productIds.length > 0;
      const context = await this.memory.ideaContext(batch.workspaceId, batch.brandId, { productIds: batch.productIds });
      const history = await this.history(batch, today);
      const picked = pickOfferings(context.offerings, history, today, DAILY_IDEAS_PER_KIND);
      // With an approved strategy each slot has a pillar, and only product pillars take a product.
      const planned = !scoped && context.strategy ? pillarSlots(context.strategy, batch.kind, today, DAILY_IDEAS_PER_KIND) : null;
      const offerings = planned ? offeringsFor(planned, picked, batch.kind) : picked;
      // A selection of products gets ideas only for those products, never brand-wide ones to fill the gap.
      if (scoped && offerings.length === 0) throw new Error('None of the selected products is in stock');
      const slotCount = scoped ? offerings.length : DAILY_IDEAS_PER_KIND;
      const slots: IdeaSlot[] = Array.from({ length: slotCount }, (_, i) => ({
        position: i + 1,
        offering: offerings[i] ? offeringFacts(offerings[i]) : null,
        ...(planned?.[i] && { pillar: pillarFacts(planned[i]) }),
        ...(planned?.[i]?.carousel && { slides: CAROUSEL_DEFAULT_SLIDES }),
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
        ...(planned && { reviews: context.strategy!.reviews }),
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

      await this.save(batch, context, (idea) => offerings[idea.position - 1] ?? null, result.ideas, {
        inputs: {
          ...(planned && { strategyVersion: context.strategy!.version }),
          offerings: offerings.flatMap((o) => (o ? [o.id] : [])),
          signals: signals.map((s) => s.id),
          trendCount: trends.length,
        },
        model: usage[0]!.model,
        promptVersion: result.promptVersion,
        promptTokens: usage.reduce((sum, u) => sum + u.promptTokens, 0),
        completionTokens: usage.reduce((sum, u) => sum + u.completionTokens, 0),
        costUsd: usage.every((u) => u.costUsd === null) ? null : usage.reduce((sum, u) => sum + (u.costUsd ?? 0), 0),
      }, new Map(planned?.map((slot, i) => [i + 1, slot])));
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

  // One plan's ideas for one day: each post has its own product, and every idea must differ from the others
  // in the plan. The product is decided before the model is asked, never assigned afterwards.
  private async buildPlanBatch(batch: BatchRow): Promise<void> {
    const today = dateAsDay(batch.day);
    try {
      // Posts that reused an idea already have one; only the others are written now.
      const allSlots = planSlotsOf(batch.inputs);
      const slots = allSlots.filter((slot) => !slot.reusedIdeaId);
      if (slots.length === 0) return this.markReady(batch);
      const chooses = slots.some((slot) => slot.choose);
      const productIds = [...new Set(slots.flatMap((slot) => (slot.productId ? [slot.productId] : [])))];
      const context = await this.memory.ideaContext(batch.workspaceId, batch.brandId, { productIds: chooses ? [] : productIds });
      const offerings = new Map(context.offerings.map((offering) => [offering.id, offering]));
      // With no product to choose from, a post the model should have chosen for becomes a brand post.
      const choices = chooses ? context.offerings : [];
      const planned = context.strategy ? pillarSlots(context.strategy, batch.kind, today, slots.length) : null;
      const pillarAt = new Map(slots.map((slot, i) => [slot.position, planned?.[i]]));
      // The AI picks a product only where the pillar's pictures show one; a product the owner picked stays.
      const chosenByAi = (slot: PlanSlot) => slot.choose === true && choices.length > 0 && (pillarAt.get(slot.position)?.pillar.usesProduct ?? true);
      const aiSlots: IdeaSlot[] = slots.map((slot) => {
        const pillar = pillarAt.get(slot.position);
        const strategyFields = pillar && { pillar: pillarFacts(pillar), ...(pillar.carousel && { slides: CAROUSEL_DEFAULT_SLIDES }) };
        if (slot.choose) return { position: slot.position, offering: null, choose: chosenByAi(slot), ...strategyFields };
        if (!slot.productId) return { position: slot.position, offering: null, ...strategyFields };
        const offering = offerings.get(slot.productId);
        if (!offering) throw new Error('A selected product is not in the catalogue');
        return { position: slot.position, offering: offeringFacts(offering), ...strategyFields };
      });
      const history = await this.planHistory(batch);
      // The reused ideas are written already, so the new ones must not repeat them either.
      const exclusions = [...history.texts, ...(await this.textsOf(batch.workspaceId, allSlots.flatMap((slot) => (slot.reusedIdeaId ? [slot.reusedIdeaId] : []))))];
      const trends = await this.trends.trendsFor(context);
      const signals = buildSignals({ today, trends, competitors: context.competitors });
      const input = {
        kind: batch.kind,
        brandName: context.brandName,
        contextText: context.contextText,
        today,
        language: context.defaultLanguage,
        displayLanguage: await this.ownerLocale(batch.workspaceId),
        slots: aiSlots,
        signals,
        recentTitles: exclusions,
        usedTitles: [],
        choices: choices.map(offeringChoice),
        avoidOfferingIds: chooses ? history.productIds : undefined,
        ...(planned && { reviews: context.strategy!.reviews }),
      };

      const choiceIds = new Set(choices.map((choice) => choice.id));
      const acceptable = (ideas: DailyIdeaDraft[]) =>
        distinctAndComplete(ideas, aiSlots, exclusions) &&
        ideas.every((idea) => !aiSlots.find((slot) => slot.position === idea.position)?.choose || choiceIds.has(idea.offeringId ?? ''));
      let result = await this.ai.writeDailyIdeas(input);
      let usage = [result.usage];
      if (!acceptable(result.ideas)) {
        const retry = await this.ai.writeDailyIdeas(input);
        usage = [...usage, retry.usage];
        if (acceptable(retry.ideas)) result = retry;
      }
      if (!acceptable(result.ideas)) throw new Error('Ideas repeated, missing or for an unknown product');

      // A post that was given a product keeps it; a post the model chose for gets the product it named.
      await this.save(batch, context, (idea) => {
        const slot = slots.find((candidate) => candidate.position === idea.position);
        if (slot?.choose) return chosenByAi(slot) && idea.offeringId ? (offerings.get(idea.offeringId) ?? null) : null;
        const productId = slot?.productId ?? null;
        return productId ? (offerings.get(productId) ?? null) : null;
      }, result.ideas, {
        inputs: batch.inputs as Prisma.InputJsonValue,
        model: usage[0]!.model,
        promptVersion: result.promptVersion,
        promptTokens: usage.reduce((sum, u) => sum + u.promptTokens, 0),
        completionTokens: usage.reduce((sum, u) => sum + u.completionTokens, 0),
        costUsd: usage.every((u) => u.costUsd === null) ? null : usage.reduce((sum, u) => sum + (u.costUsd ?? 0), 0),
      }, pillarAt);
    } catch (error) {
      this.logger.warn(`Plan ideas batch ${batch.id} failed (${error instanceof Error ? error.message : 'unknown'})`);
      await this.prisma.withTenant(batch.workspaceId, (tx) =>
        tx.ideaBatch.update({
          where: { id: batch.id },
          data: { status: 'failed', message: FAILED, leaseUntil: null, finishedAt: new Date() },
        }),
      );
    }
  }

  // A new idea for one post of a plan, for the product it now has. It is returned, not stored: the caller
  // stores it only if the plan is still as it was, so a failed or stale attempt leaves the old idea in place.
  async draftPostIdea(batch: BatchRow, slot: PlanSlot, position: number): Promise<Prisma.DailyIdeaUncheckedCreateInput> {
    const today = dateAsDay(batch.day);
    const context = await this.memory.ideaContext(batch.workspaceId, batch.brandId, {
      productIds: slot.productId ? [slot.productId] : [],
    });
    const offering = slot.productId ? (context.offerings.find((o) => o.id === slot.productId) ?? null) : null;
    if (slot.productId && !offering) throw new Error('The product is not in the catalogue');
    const aiSlots: IdeaSlot[] = [{ position: 1, offering: offering ? offeringFacts(offering) : null }];
    const exclusions = (await this.planHistory(batch)).texts;
    const trends = await this.trends.trendsFor(context);
    const input = {
      kind: batch.kind,
      brandName: context.brandName,
      contextText: context.contextText,
      today,
      language: context.defaultLanguage,
      displayLanguage: await this.ownerLocale(batch.workspaceId),
      slots: aiSlots,
      signals: buildSignals({ today, trends, competitors: context.competitors }),
      recentTitles: exclusions,
      usedTitles: [],
    };
    let result = await this.ai.writeDailyIdeas(input);
    if (!distinctAndComplete(result.ideas, aiSlots, exclusions)) {
      const retry = await this.ai.writeDailyIdeas(input);
      if (distinctAndComplete(retry.ideas, aiSlots, exclusions)) result = retry;
    }
    if (!distinctAndComplete(result.ideas, aiSlots, exclusions)) throw new Error('The new idea repeated an existing one');
    return { ...rowOf(batch, context, result.ideas[0]!, position, offering), batchId: batch.id };
  }

  private async textsOf(workspaceId: string, ideaIds: string[]): Promise<string[]> {
    if (ideaIds.length === 0) return [];
    const rows = await this.prisma.withTenant(workspaceId, (tx) =>
      tx.dailyIdea.findMany({ where: { id: { in: ideaIds } }, select: { title: true, hook: true } }),
    );
    return rows.flatMap((row) => [row.title, row.hook]);
  }

  private async markReady(batch: BatchRow): Promise<void> {
    await this.prisma.withTenant(batch.workspaceId, (tx) =>
      tx.ideaBatch.update({ where: { id: batch.id }, data: { status: 'ready', message: null, leaseUntil: null, finishedAt: new Date() } }),
    );
  }

  // Titles and hooks already written for this plan, on any day, so no post repeats them; and the products
  // those posts are about, so the model prefers others where it can.
  private async planHistory(batch: BatchRow): Promise<{ texts: string[]; productIds: string[] }> {
    const rows = await this.prisma.withTenant(batch.workspaceId, (tx) =>
      tx.dailyIdea.findMany({
        where: { batch: { brandId: batch.brandId, scope: batch.scope, id: { not: batch.id } } },
        select: { title: true, hook: true, productId: true },
      }),
    );
    return {
      texts: rows.flatMap((row) => [row.title, row.hook]),
      productIds: [...new Set(rows.flatMap((row) => (row.productId ? [row.productId] : [])))],
    };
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
    offeringOf: (idea: DailyIdeaDraft) => IdeaOffering | null,
    ideas: DailyIdeaDraft[],
    record: Omit<Prisma.IdeaBatchUpdateInput, 'status'>,
    // By idea position.
    planned: ReadonlyMap<number, PillarSlot | undefined> = new Map(),
  ): Promise<void> {
    await this.prisma.withTenant(batch.workspaceId, async (tx) => {
      await tx.dailyIdea.deleteMany({ where: { batchId: batch.id } });
      await tx.dailyIdea.createMany({
        data: ideas.map((idea) => {
          const slot = planned.get(idea.position);
          return {
            ...rowOf(batch, context, idea, idea.position, offeringOf(idea), slot?.carousel ? CAROUSEL_DEFAULT_SLIDES : null),
            ...(slot && { pillarKey: slot.pillar.key, pillarName: slot.pillar.name, planned: slot.planned }),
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

export interface PlanSlot {
  position: number;
  productId: string | null;
  // The model picks this post's product, from the brand's products.
  choose?: boolean;
  // The unused idea this post reuses, decided once when the day's batch was made.
  reusedIdeaId?: string | null;
}

function offeringChoice(offering: IdeaOffering) {
  return {
    id: offering.id,
    kind: offering.kind,
    name: offering.name,
    category: offering.category,
    description: offering.description,
    price: offering.price,
  };
}

// The slots a plan batch was queued with: one per post, in post order.
function planSlotsOf(inputs: BatchRow['inputs']): PlanSlot[] {
  const slots = (inputs as { slots?: PlanSlot[] } | null)?.slots ?? [];
  return slots.map((slot) => ({
    position: slot.position,
    productId: slot.productId ?? null,
    choose: slot.choose === true,
    reusedIdeaId: slot.reusedIdeaId ?? null,
  }));
}

const normalized = (text: string) => text.trim().toLowerCase().replace(/\s+/g, ' ');

// One idea for every post, and no title or hook repeated within the plan or against what is already written.
function distinctAndComplete(ideas: DailyIdeaDraft[], slots: IdeaSlot[], exclusions: string[]): boolean {
  if (ideas.length !== slots.length) return false;
  const positions = new Set(slots.map((slot) => slot.position));
  if (!ideas.every((idea) => positions.has(idea.position))) return false;
  const seen = new Set(exclusions.map(normalized));
  for (const idea of ideas) {
    for (const text of [idea.title, idea.hook]) {
      if (seen.has(normalized(text))) return false;
      seen.add(normalized(text));
    }
  }
  return true;
}

// One stored idea. The product is the one the post was given; the idea's own prefill uses it too.
function rowOf(batch: BatchRow, context: IdeaContext, idea: DailyIdeaDraft, position: number, offering: IdeaOffering | null, slides: number | null = null) {
  return {
    workspaceId: batch.workspaceId,
    batchId: batch.id,
    position,
    productId: offering?.id ?? null,
    productName: offering?.name ?? null,
    title: idea.title,
    hook: idea.hook,
    whyNow: { type: idea.reason.type, label: idea.reason.label, signalId: idea.reason.signalId },
    format: idea.format,
    prefill: prefillOf(batch.kind, idea, offering?.id ?? null, context, slides) as Prisma.InputJsonValue,
  };
}

// Products go, in order, to the slots whose pillar shows one. A reel is always about a product, so
// reel slots share them when there are fewer than there are slots.
function offeringsFor(slots: PillarSlot[], picked: IdeaOffering[], kind: IdeaKind): (IdeaOffering | null)[] {
  let next = 0;
  return slots.map(({ pillar }) => {
    if (kind === 'post' && !pillar.usesProduct) return null;
    const offering = kind === 'reel' && picked.length ? picked[next % picked.length]! : (picked[next] ?? null);
    next += 1;
    return offering;
  });
}

function pillarFacts({ pillar }: PillarSlot): NonNullable<IdeaSlot['pillar']> {
  const { name, category, themes, messaging, creativeDirection } = pillar;
  const { label, purpose } = PILLAR_CATEGORY_INFO[category];
  return { name, category: `${label}: ${purpose}`, themes, messaging, creativeDirection };
}

function offeringFacts({ kind, name, category, description, price }: IdeaOffering): IdeaSlot['offering'] {
  return { kind, name, category, description, price };
}

// What "Use" fills in the Create settings for this idea.
function prefillOf(kind: IdeaKind, idea: DailyIdeaDraft, productId: string | null, context: IdeaContext, slides: number | null): IdeaPrefill {
  if (kind === 'post') {
    // Carousel slides are all one shape, and 4:5 takes the most screen.
    return { kind, brief: idea.brief, headline: idea.headline, design: idea.design, format: slides ? 'portrait' : idea.shape, productId, slides };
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
