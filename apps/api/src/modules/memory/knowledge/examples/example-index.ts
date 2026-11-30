import { createHash } from 'node:crypto';
import { Injectable } from '@nestjs/common';
import type { TenantTx } from '@/infra/prisma';
import { estimateTokens } from '../context/assemble';

// Chunks with this entity type prefix are the owner's approved work, not business facts:
// default retrieval leaves them out and the entity indexer leaves them alone.
export const EXAMPLE_ENTITY_PREFIX = 'example:';
const EXAMPLES_SOURCE_URI = 'brand://approved-examples';
const MAX_EXAMPLE_CHARS = 2_000;

export const exampleEntityType = (kind: string) => `${EXAMPLE_ENTITY_PREFIX}${kind}`;

export interface ApprovedExample {
  kind: string;
  // The record the example came from, so a later change or rejection replaces or removes it.
  subjectId: string;
  title: string;
  text: string;
}

const sha256 = (text: string) => createHash('sha256').update(text).digest('hex');

// Keeps the owner's approved outputs searchable as examples (ADR 0014). One live chunk per
// subject: approving a new version replaces the old one. Vectors follow through EmbeddingService.
@Injectable()
export class ExampleIndex {
  // True when something new was indexed and needs embedding.
  async remember(tx: TenantTx, workspaceId: string, brandId: string, example: ApprovedExample): Promise<boolean> {
    const content = example.text.trim().slice(0, MAX_EXAMPLE_CHARS);
    if (!content) return false;
    const entityType = exampleEntityType(example.kind);
    const contentHash = sha256(`${entityType}:${example.subjectId}:${content}`);

    const existing = await tx.knowledgeChunk.findMany({
      where: { brandId, entityType, entityId: example.subjectId },
      select: { id: true, state: true, version: true, contentHash: true },
    });
    const active = existing.filter((c) => c.state === 'active');
    if (active.length === 1 && active[0]?.contentHash === contentHash) return false;

    await this.retire(tx, active.map((c) => c.id));
    const source = await tx.knowledgeSource.upsert({
      where: { brandId_kind_uri: { brandId, kind: 'manual', uri: EXAMPLES_SOURCE_URI } },
      create: { workspaceId, brandId, kind: 'manual', uri: EXAMPLES_SOURCE_URI, label: 'Approved work' },
      update: {},
    });
    await tx.knowledgeChunk.createMany({
      data: [
        {
          workspaceId,
          brandId,
          sourceId: source.id,
          entityType,
          entityId: example.subjectId,
          ordinal: 0,
          content,
          contentHash,
          tokenCount: estimateTokens(content),
          version: Math.max(0, ...existing.map((c) => c.version)) + 1,
          metadata: { title: example.title.slice(0, 120) },
        },
      ],
      skipDuplicates: true,
    });
    return true;
  }

  async forget(tx: TenantTx, brandId: string, kind: string, subjectId: string): Promise<void> {
    const active = await tx.knowledgeChunk.findMany({
      where: { brandId, entityType: exampleEntityType(kind), entityId: subjectId, state: 'active' },
      select: { id: true },
    });
    await this.retire(tx, active.map((c) => c.id), 'deleted');
  }

  // A vector for text that is no longer live must not linger; it can always be rebuilt.
  private async retire(tx: TenantTx, ids: string[], state: 'superseded' | 'deleted' = 'superseded'): Promise<void> {
    if (ids.length === 0) return;
    await tx.knowledgeChunk.updateMany({ where: { id: { in: ids } }, data: { state } });
    await tx.knowledgeEmbedding.deleteMany({ where: { chunkId: { in: ids } } });
  }
}
