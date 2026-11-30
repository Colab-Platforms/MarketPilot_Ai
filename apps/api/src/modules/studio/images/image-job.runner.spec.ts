import { recipeById, type DesignRecipe, type ImageBrief, type ImageConcept } from '@/modules/ai';
import { withConcept } from './image-job.runner';

const brief: ImageBrief = {
  request: 'Diwali boxes',
  aspectRatio: '1:1',
  placement: 'an instagram feed post',
  design: 'designed',
  text: { headline: null, subheading: null, buttonText: null },
  logoUrl: null,
  brand: { name: 'Kanha Sweets', facts: [], colours: [] },
  product: null,
  styleImageUrls: [],
  learnedGuidance: [],
};
const recipes = [recipeById('handwritten-tag') as DesignRecipe];
const concept: ImageConcept = {
  recipeId: 'handwritten-tag',
  scene: 'Box on a wooden counter',
  textTreatment: 'Handwritten on the kraft tag',
  headline: 'Made fresh today',
};

describe('withConcept', () => {
  it('adds the recipe and scene, and uses the concept headline when the owner gave none', () => {
    const result = withConcept(brief, concept, recipes);
    expect(result.concept).toMatchObject({ recipeId: 'handwritten-tag', name: 'Handwritten tag', scene: 'Box on a wooden counter' });
    expect(result.text.headline).toBe('Made fresh today');
  });

  it("never replaces the owner's own headline", () => {
    const owned = { ...brief, text: { ...brief.text, headline: 'Shubh Deepavali' } };
    expect(withConcept(owned, concept, recipes).text.headline).toBe('Shubh Deepavali');
  });

  it('falls back to the plain brief without a concept or with an unknown recipe', () => {
    expect(withConcept(brief, null, recipes).concept).toBeNull();
    expect(withConcept(brief, { ...concept, recipeId: 'gone' }, recipes)).toEqual({ ...brief, concept: null });
  });
});
