import type { ImageBrief } from '../image-generate/image-prompt';
import { normalizeCarousel, type CarouselPlanInput } from './carousel-plan.task';
import { composeSlidePrompt } from './carousel-slide-prompt';

const input: CarouselPlanInput = {
  brandName: 'Take',
  business: '',
  request: 'Why your thirties decide how you age',
  slides: 3,
  headline: null,
  product: null,
};
const answer = {
  label: 'Longevity',
  look: 'Warm film photography',
  slides: [0, 1, 2, 3].map((i) => ({ headline: `Point ${i}`, body: 'Short line', scene: 'A runner at dawn', showsProduct: true })),
};
const brief: ImageBrief = {
  request: input.request,
  aspectRatio: '4:5',
  placement: 'an instagram feed',
  design: 'designed',
  text: { headline: null, subheading: null, buttonText: null },
  logoUrl: 'https://img.example/logo.png',
  brand: { name: 'Take', facts: [], colours: [] },
  product: null,
  styleImageUrls: ['https://img.example/liked.jpg'],
  learnedGuidance: [],
};

describe('carousel', () => {
  it('keeps the asked number of slides, with no product unless one was selected', () => {
    const plan = normalizeCarousel(answer, input);
    expect(plan.slides).toHaveLength(3);
    expect(plan.slides.every((slide) => !slide.showsProduct)).toBe(true);
  });

  it('refuses a plan with too few slides, and keeps the owner’s cover headline', () => {
    expect(() => normalizeCarousel(answer, { ...input, slides: 6 })).toThrow('too few slides');
    expect(normalizeCarousel(answer, { ...input, headline: 'The decade that decides' }).slides[0]!.headline).toBe('The decade that decides');
  });

  it('matches later slides to the cover, and asks for a swipe on all but the last', () => {
    const plan = normalizeCarousel(answer, input);
    const cover = composeSlidePrompt({ brief, plan, index: 0, coverUrl: null });
    const last = composeSlidePrompt({ brief, plan, index: 2, coverUrl: 'https://img.example/cover.jpg' });
    expect(cover.references).toEqual(['https://img.example/logo.png', 'https://img.example/liked.jpg']);
    expect(cover.prompt).toContain('swipe →');
    expect(last.references).toEqual(['https://img.example/logo.png', 'https://img.example/cover.jpg']);
    expect(last.prompt).toContain('slide 1 of this carousel');
    expect(last.prompt).not.toContain('swipe →');
  });
});
