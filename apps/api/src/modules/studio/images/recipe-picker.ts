import type { ImageDesign, OfferingKind } from '@marketpilot/contracts';
import type { DesignRecipe } from '@/modules/ai';

// How many recipes the creative director chooses from: enough for real choice, few enough
// that each direction stays in the prompt in full.
export const MIN_CANDIDATES = 4;
// A brand's last few recipes are held back so consecutive posts do not look alike.
export const RECENT_HELD_BACK = 6;

export interface RecipeStats {
  likes: number;
  dislikes: number;
}

export interface PickRecipesInput {
  recipes: readonly DesignRecipe[];
  design: ImageDesign;
  // The confirmed business category, e.g. "Sweet shop, mithai". Empty when unknown.
  category: string;
  request: string;
  // What the image is about; null for a post about the business itself.
  offeringKind?: OfferingKind | null;
  // Newest first, as used by this brand's recent images.
  recentRecipeIds: string[];
  stats: ReadonlyMap<string, RecipeStats>;
  variants: number;
  // Returns a number in [0, 1); injected so tests are deterministic.
  random: () => number;
}

const wordsOf = (text: string) => text.toLowerCase().split(/[^\p{L}\p{N}]+/u).filter(Boolean);

// Short keywords must match a whole word ("off" is not "office"); longer ones also match
// word starts ("launch" matches "launching").
function mentions(words: string[], keyword: string): boolean {
  if (keyword.includes(' ')) return words.join(' ').includes(keyword);
  return words.some((w) => w === keyword || (keyword.length >= 4 && w.startsWith(keyword)));
}

// Laplace-smoothed like rate centred on zero: an untried recipe scores 0, a loved one up to +1.
const taste = (s: RecipeStats | undefined) => (s ? ((s.likes + 1) / (s.likes + s.dislikes + 2) - 0.5) * 2 : 0);

// Scores every recipe that fits the design and returns the best few, with some randomness so
// two similar requests still get different directions (ADR 0015).
export function pickRecipes(input: PickRecipesInput): DesignRecipe[] {
  const categoryWords = wordsOf(input.category);
  const requestWords = wordsOf(input.request);
  const recent = new Set(input.recentRecipeIds.slice(0, RECENT_HELD_BACK));
  const count = Math.max(MIN_CANDIDATES, input.variants + 2);

  const subject = input.offeringKind ?? 'brand';
  // Brand directions never mention an item; the others all assume one, even without `only`.
  const suits = (r: DesignRecipe) => (subject === 'brand' ? r.only === 'brand' : !r.only || r.only === subject);

  return input.recipes
    .filter((r) => r.designs.includes(input.design) && suits(r))
    .map((recipe) => {
      const fits = recipe.fits.length === 0 ? 0.5 : recipe.fits.some((k) => mentions(categoryWords, k)) ? 2 : categoryWords.length > 0 ? -1 : 0;
      const occasion = recipe.occasions.some((k) => mentions(requestWords, k)) ? 2 : 0;
      const score = fits + occasion + taste(input.stats.get(recipe.id)) - (recent.has(recipe.id) ? 3 : 0) + input.random();
      return { recipe, score };
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, count)
    .map(({ recipe }) => recipe);
}
