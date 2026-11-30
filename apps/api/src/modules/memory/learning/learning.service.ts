import { Injectable, Logger } from '@nestjs/common';
import { z } from 'zod';
import { ErrorCode, type LearnedPreference } from '@marketpilot/contracts';
import { DomainError } from '@/common';
import { PrismaService, type TenantTx } from '@/infra/prisma';
import { EmbeddingService } from '../knowledge/embedding.service';
import { ExampleIndex } from '../knowledge/examples/example-index';
import { EDIT_SIGNALS, editSignals } from './edit-signals';
import { APPLIED_STATUSES, toLearnedPreference } from './learned-preferences';
import { IMAGE_WINDOW, TEXT_WINDOW, learnImageRules, learnTextRules, type LearnedRule } from './learning-rules';
import { latestPerSubject, recordEvent } from './memory-events';
import { planPreferences } from './preference-plan';

// Kinds of AI text the owner reviews. Add one when a feature starts producing it.
export const CONTENT_KINDS = ['caption'] as const;
export type ContentKind = (typeof CONTENT_KINDS)[number];

// Rule-based, like every source_trust: counted owner behaviour, below what the owner states outright.
const FEEDBACK_TRUST = 0.8;
// Mind changes add events, so read more than the window to still fill it after de-duplication.
const EVENTS_READ_FACTOR = 3;
const MAX_STORED_TEXT = 4_000;

export interface ImageRatingInput {
  assetId: string;
  // Null when the person cleared their rating.
  rating: 'like' | 'dislike' | null;
  reasons: string[];
}

export interface ContentReviewInput {
  kind: ContentKind;
  // The record holding the text (a post, a draft), so a later review replaces this one.
  subjectId: string;
  generated: string;
  // What the owner approved, after any edits. Ignored on rejection.
  final: string | null;
  decision: 'approved' | 'rejected';
  reason?: string | null;
}

export interface ReelIdeaChoice {
  ideaId: string;
  title: string;
  text: string;
}

const ratingPayload = z.object({ rating: z.enum(['like', 'dislike']), reasons: z.array(z.string()) });
const reviewPayload = z.object({
  decision: z.enum(['approved', 'edited', 'rejected']),
  signals: z.array(z.enum(EDIT_SIGNALS)),
});

const clip = (text: string) => text.slice(0, MAX_STORED_TEXT);

// The learning loop (ADR 0014): records what the owner did with AI output, keeps approved
// work as examples and recounts the evidence behind learned preferences, all in one transaction.
@Injectable()
export class LearningService {
  private readonly logger = new Logger(LearningService.name);

  constructor(
    private readonly prisma: PrismaService,
    private readonly examples: ExampleIndex,
    private readonly embeddings: EmbeddingService,
  ) {}

  recordImageRating(workspaceId: string, brandId: string, actorUserId: string, input: ImageRatingInput): Promise<void> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      await recordEvent(tx, workspaceId, {
        brandId,
        actorUserId,
        type: 'image.rated',
        subjectType: 'asset',
        subjectId: input.assetId,
        payload: { rating: input.rating, reasons: input.rating === 'dislike' ? input.reasons : [] },
      });
      await this.relearnImages(tx, workspaceId, brandId);
    });
  }

  recordStyleReference(workspaceId: string, brandId: string, actorUserId: string, assetId: string, on: boolean): Promise<void> {
    return this.prisma.withTenant(workspaceId, (tx) =>
      recordEvent(tx, workspaceId, {
        brandId,
        actorUserId,
        type: 'image.starred',
        subjectType: 'asset',
        subjectId: assetId,
        payload: { on },
      }),
    );
  }

  async recordContentReview(workspaceId: string, brandId: string, actorUserId: string, input: ContentReviewInput): Promise<void> {
    const final = input.decision === 'approved' ? (input.final ?? input.generated) : null;
    const decision = final === null ? 'rejected' : final.trim() === input.generated.trim() ? 'approved' : 'edited';
    const signals = final !== null && decision === 'edited' ? editSignals(input.generated, final) : [];

    const indexed = await this.prisma.withTenant(workspaceId, async (tx) => {
      await recordEvent(tx, workspaceId, {
        brandId,
        actorUserId,
        type: 'content.reviewed',
        subjectType: 'content',
        subjectId: input.subjectId,
        payload: {
          kind: input.kind,
          decision,
          signals,
          generated: clip(input.generated),
          final: final === null ? null : clip(final),
          reason: input.reason ?? null,
        },
      });
      let changed = false;
      if (final === null) await this.examples.forget(tx, brandId, input.kind, input.subjectId);
      else changed = await this.examples.remember(tx, workspaceId, brandId, { kind: input.kind, subjectId: input.subjectId, title: input.kind, text: final });
      await this.relearnText(tx, workspaceId, brandId, input.kind);
      return changed;
    });
    if (indexed) this.embedLater(workspaceId, brandId);
  }

  async recordReelIdeaChosen(workspaceId: string, brandId: string, actorUserId: string | null, choice: ReelIdeaChoice): Promise<void> {
    const indexed = await this.prisma.withTenant(workspaceId, async (tx) => {
      await recordEvent(tx, workspaceId, {
        brandId,
        actorUserId,
        type: 'reel.idea_chosen',
        subjectType: 'reel_idea',
        subjectId: choice.ideaId,
        payload: { title: choice.title, text: clip(choice.text) },
      });
      return this.examples.remember(tx, workspaceId, brandId, {
        kind: 'reel_idea',
        subjectId: choice.ideaId,
        title: choice.title,
        text: choice.text,
      });
    });
    if (indexed) this.embedLater(workspaceId, brandId);
  }

  list(workspaceId: string, brandId: string): Promise<LearnedPreference[]> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const rows = await tx.memoryPreference.findMany({
        where: { brandId, sourceType: 'feedback', status: { in: APPLIED_STATUSES } },
        orderBy: [{ updatedAt: 'desc' }, { id: 'desc' }],
      });
      return rows.map(toLearnedPreference);
    });
  }

  keep(workspaceId: string, brandId: string, actorUserId: string, id: string): Promise<void> {
    return this.decide(workspaceId, brandId, actorUserId, id, 'kept');
  }

  remove(workspaceId: string, brandId: string, actorUserId: string, id: string): Promise<void> {
    return this.decide(workspaceId, brandId, actorUserId, id, 'removed');
  }

  private decide(workspaceId: string, brandId: string, actorUserId: string, id: string, decision: 'kept' | 'removed'): Promise<void> {
    return this.prisma.withTenant(workspaceId, async (tx) => {
      const found = await tx.memoryPreference.findFirst({
        where: { id, brandId, sourceType: 'feedback', status: { in: APPLIED_STATUSES } },
      });
      if (!found) throw new DomainError(ErrorCode.NotFound, 'That learned preference was not found', 404);
      await tx.memoryPreference.update({
        where: { id },
        data:
          decision === 'kept'
            ? { status: 'verified', verifiedAt: new Date(), verifiedByUserId: actorUserId }
            : { status: 'rejected' },
      });
      await recordEvent(tx, workspaceId, {
        brandId,
        actorUserId,
        type: decision === 'kept' ? 'preference.kept' : 'preference.removed',
        subjectType: 'preference',
        subjectId: id,
        payload: { key: found.key },
      });
    });
  }

  private async relearnImages(tx: TenantTx, workspaceId: string, brandId: string): Promise<void> {
    const rows = await tx.memoryEvent.findMany({
      where: { brandId, type: 'image.rated' },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: IMAGE_WINDOW * EVENTS_READ_FACTOR,
      select: { subjectId: true, actorUserId: true, payload: true },
    });
    const ratings = latestPerSubject(rows).flatMap((row) => {
      const parsed = ratingPayload.safeParse(row.payload);
      return parsed.success ? [parsed.data] : [];
    });
    await this.apply(tx, workspaceId, brandId, 'image.', learnImageRules(ratings));
  }

  private async relearnText(tx: TenantTx, workspaceId: string, brandId: string, kind: ContentKind): Promise<void> {
    const rows = await tx.memoryEvent.findMany({
      where: { brandId, type: 'content.reviewed', payload: { path: ['kind'], equals: kind } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: TEXT_WINDOW * EVENTS_READ_FACTOR,
      select: { subjectId: true, actorUserId: true, payload: true },
    });
    const reviews = latestPerSubject(rows).flatMap((row) => {
      const parsed = reviewPayload.safeParse(row.payload);
      return parsed.success ? [parsed.data] : [];
    });
    await this.apply(tx, workspaceId, brandId, `text.${kind}.`, learnTextRules(kind, reviews));
  }

  private async apply(tx: TenantTx, workspaceId: string, brandId: string, scope: string, rules: LearnedRule[]): Promise<void> {
    const existing = await tx.memoryPreference.findMany({
      where: { brandId, key: { startsWith: scope } },
      select: { id: true, key: true, status: true },
    });
    const learned = (rule: LearnedRule) => ({
      value: { guidance: rule.guidance },
      confidence: rule.confidence,
      evidence: { supporting: rule.supporting, window: rule.window },
    });
    for (const change of planPreferences(scope, existing, rules)) {
      if (change.op === 'create') {
        // Skips a row a concurrent request created a moment ago; the next event refreshes it.
        await tx.memoryPreference.createMany({
          data: [
            {
              workspaceId,
              brandId,
              key: change.rule.key,
              sourceType: 'feedback',
              sourceTrust: FEEDBACK_TRUST,
              status: 'candidate',
              ...learned(change.rule),
            },
          ],
          skipDuplicates: true,
        });
      } else if (change.op === 'refresh') {
        await tx.memoryPreference.update({ where: { id: change.id }, data: { status: change.status, ...learned(change.rule) } });
      } else {
        await tx.memoryPreference.update({ where: { id: change.id }, data: { status: 'stale' } });
      }
    }
  }

  private embedLater(workspaceId: string, brandId: string): void {
    void this.embeddings.indexBrand(workspaceId, brandId).catch((error: unknown) => {
      this.logger.warn(`Embedding examples failed: ${error instanceof Error ? error.message : 'unknown'}`);
    });
  }
}
