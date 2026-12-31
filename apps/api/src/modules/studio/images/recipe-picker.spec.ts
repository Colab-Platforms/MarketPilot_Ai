import { DESIGN_RECIPES, type DesignRecipe } from '@/modules/ai';
import { pickRecipes, type PickRecipesInput } from './recipe-picker';

const recipe = (id: string, extra: Partial<DesignRecipe> = {}): DesignRecipe => ({
  id,
  name: id,
  designs: ['designed', 'minimal', 'photo'],
  fits: [],
  occasions: [],
  direction: id,
  ...extra,
});

const base = (extra: Partial<PickRecipesInput> = {}): PickRecipesInput => ({
  recipes: [],
  design: 'designed',
  category: '',
  request: 'A post for our shop',
  recentRecipeIds: [],
  stats: new Map(),
  variants: 1,
  offeringKind: 'product',
  random: () => 0,
  ...extra,
});

const ids = (recipes: DesignRecipe[]) => recipes.map((r) => r.id);

describe('pickRecipes', () => {
  it('only offers recipes that fit the design style', () => {
    const recipes = [recipe('a', { designs: ['photo'] }), recipe('b', { designs: ['designed'] })];
    expect(ids(pickRecipes(base({ recipes })))).toEqual(['b']);
  });

  it('prefers recipes for the business category and the occasion in the request', () => {
    const recipes = [
      recipe('any'),
      recipe('salon', { fits: ['salon'] }),
      recipe('sweets', { fits: ['sweet'] }),
      recipe('diwali', { occasions: ['diwali'] }),
    ];
    const picked = pickRecipes(base({ recipes, category: 'Sweet shop', request: 'Diwali boxes are here' }));
    expect(ids(picked).slice(0, 2).sort()).toEqual(['diwali', 'sweets']);
    expect(ids(picked).at(-1)).toBe('salon');
  });

  it('matches short keywords only as whole words', () => {
    const recipes = [recipe('plain'), recipe('offer', { occasions: ['off'] })];
    expect(ids(pickRecipes(base({ recipes, request: 'Our new office is open' })))[0]).toBe('plain');
    expect(ids(pickRecipes(base({ recipes, request: '20% off today' })))[0]).toBe('offer');
  });

  it('holds back recipes the brand used recently and favours the ones it liked', () => {
    const recipes = [recipe('used'), recipe('liked'), recipe('disliked'), recipe('fresh')];
    const picked = pickRecipes(
      base({
        recipes,
        recentRecipeIds: ['used'],
        stats: new Map([
          ['liked', { likes: 4, dislikes: 0 }],
          ['disliked', { likes: 0, dislikes: 4 }],
        ]),
      }),
    );
    expect(ids(picked)).toEqual(['liked', 'fresh', 'disliked', 'used']);
  });

  it('keeps object recipes away from services, and service recipes away from products', () => {
    const recipes = [recipe('both'), recipe('object', { only: 'product' }), recipe('visit', { only: 'service' })];
    expect(ids(pickRecipes(base({ recipes, offeringKind: 'service' }))).sort()).toEqual(['both', 'visit']);
    expect(ids(pickRecipes(base({ recipes, offeringKind: 'product' }))).sort()).toEqual(['both', 'object']);
  });

  it('offers only brand directions for a post about the business itself', () => {
    const recipes = [recipe('both'), recipe('object', { only: 'product' }), recipe('story', { only: 'brand' })];
    expect(ids(pickRecipes(base({ recipes, offeringKind: null })))).toEqual(['story']);
    expect(ids(pickRecipes(base({ recipes, offeringKind: 'product' }))).sort()).toEqual(['both', 'object']);
  });

  it('has enough recipes for a service in every design style', () => {
    for (const design of ['designed', 'minimal', 'photo'] as const) {
      expect(DESIGN_RECIPES.filter((r) => r.designs.includes(design) && (!r.only || r.only === 'service')).length).toBeGreaterThanOrEqual(5);
    }
  });

  it('offers at least four, and two more than the options asked for', () => {
    expect(pickRecipes(base({ recipes: DESIGN_RECIPES }))).toHaveLength(4);
    expect(pickRecipes(base({ recipes: DESIGN_RECIPES, variants: 4 }))).toHaveLength(6);
  });

  it('has enough recipes for four different options in every design style', () => {
    for (const design of ['designed', 'minimal', 'photo'] as const) {
      expect(DESIGN_RECIPES.filter((r) => r.designs.includes(design) && r.only === 'brand').length).toBeGreaterThanOrEqual(6);
    }
    expect(new Set(DESIGN_RECIPES.map((r) => r.id)).size).toBe(DESIGN_RECIPES.length);
  });
});
