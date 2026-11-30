import { Injectable } from '@nestjs/common';
import type { TenantTx } from '@/infra/prisma';
import { AssetFeedbackService } from '@/modules/assets';
import type { RecipeStats } from './recipe-picker';

// Enough history to see a brand's taste without reading its whole archive.
const OUTPUTS_CONSIDERED = 200;

export interface RecipeHistory {
  // Newest first, one entry per image.
  recentRecipeIds: string[];
  stats: Map<string, RecipeStats>;
}

// Which design recipes this brand's recent images followed, and how people rated them (ADR 0015).
@Injectable()
export class RecipeHistoryReader {
  constructor(private readonly feedback: AssetFeedbackService) {}

  async read(tx: TenantTx, brandId: string): Promise<RecipeHistory> {
    const outputs = await tx.studioOutput.findMany({
      where: { recipeId: { not: null }, generation: { brandId } },
      orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
      take: OUTPUTS_CONSIDERED,
      select: { id: true, recipeId: true },
    });
    const ratings = await this.feedback.ratingsForStudioOutputs(tx, outputs.map((o) => o.id));

    const stats = new Map<string, RecipeStats>();
    for (const output of outputs) {
      const rated = ratings.get(output.id);
      if (!output.recipeId || !rated) continue;
      const current = stats.get(output.recipeId) ?? { likes: 0, dislikes: 0 };
      stats.set(output.recipeId, { likes: current.likes + rated.likes, dislikes: current.dislikes + rated.dislikes });
    }
    return { recentRecipeIds: outputs.flatMap((o) => (o.recipeId ? [o.recipeId] : [])), stats };
  }
}
