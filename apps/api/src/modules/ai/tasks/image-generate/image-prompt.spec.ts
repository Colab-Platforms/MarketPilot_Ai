import { composeImagePrompt, type ImageBrief } from './image-prompt';

const noText = { headline: null, subheading: null, buttonText: null };

const base: ImageBrief = {
  request: 'Diwali offer post for our sweets',
  aspectRatio: '4:5',
  placement: 'an instagram feed',
  design: 'photo',
  text: noText,
  logoUrl: null,
  brand: { name: 'Kanha Sweets', facts: [{ label: 'Business category', value: 'Sweet shop' }], colours: ['#c0392b'] },
  product: null,
  styleImageUrls: [],
  learnedGuidance: [],
};

const product = (count: number) => ({
  name: 'Kaju katli',
  description: 'Cashew fudge with silver leaf',
  imageUrls: Array.from({ length: count }, (_, i) => `https://img.example/p${i}.jpg`),
});

const logo = 'https://img.example/logo.png';

describe('composeImagePrompt', () => {
  it('keeps a photo-first image free of text and logos', () => {
    const { prompt, references } = composeImagePrompt(base);
    expect(prompt).toContain('Do not put any text');
    expect(prompt).toContain('Do not add any logo');
    expect(prompt).toContain('aspect ratio 4:5');
    expect(prompt).toContain('#c0392b');
    expect(references).toEqual([]);
  });

  it('follows a creative concept instead of the fixed layouts and option directions', () => {
    const concept = {
      recipeId: 'sticky-note',
      name: 'Sticky note',
      direction: 'A real sticky note on the product.',
      scene: 'Box on a desk by a window',
      textTreatment: 'Marker handwriting on the note',
    };
    const { prompt } = composeImagePrompt({ ...base, design: 'designed', layoutSeed: 0, option: { index: 1, of: 2 }, concept });
    expect(prompt).toContain('Creative concept, "Sticky note": A real sticky note on the product.');
    expect(prompt).toContain('This image: Box on a desk by a window');
    expect(prompt).not.toContain('Layout:');
    expect(prompt).not.toContain('This is option 2 of 2');
    expect(prompt).toContain('Do not put any text');
    expect(prompt).toContain('made by a person, not generated');
  });

  it('adds learned guidance as its own section, and nothing when there is none', () => {
    const { prompt } = composeImagePrompt({ ...base, learnedGuidance: ['Keep the layout simple.', 'Take care with the logo.'] });
    expect(prompt).toContain("Learned from this owner's feedback on earlier images");
    expect(prompt).toContain('- Keep the layout simple.\n- Take care with the logo.');
    expect(composeImagePrompt(base).prompt).not.toContain('Learned from');
  });

  it('asks for the headline verbatim, in any script', () => {
    const { prompt } = composeImagePrompt({ ...base, text: { ...noText, headline: 'दिवाली धमाका 20% छूट' } });
    expect(prompt).toContain('Headline: "दिवाली धमाका 20% छूट"');
    expect(prompt).toContain('exactly as written');
  });

  it('prints every line of a designed ad, with the button, and asks for rich detail', () => {
    const { prompt } = composeImagePrompt({
      ...base,
      design: 'designed',
      text: { headline: 'The Timeless Classic', subheading: 'Rich, Aromatic & Refreshing', buttonText: 'Shop now' },
    });
    expect(prompt).toContain('as a talented designer would make it by hand');
    expect(prompt).toContain('No stock badges, starbursts or template frames');
    expect(prompt).toContain('Subheading: "Rich, Aromatic & Refreshing"');
    expect(prompt).toContain('Button: "Shop now"');
  });

  it('lets a designed ad without text write its own short headline', () => {
    const { prompt } = composeImagePrompt({ ...base, design: 'designed' });
    expect(prompt).toContain('Write one short headline');
    expect(prompt).not.toContain('Do not put any text');
  });

  it('drops the button and subheading where the design has no place for them', () => {
    const text = { headline: 'Fresh today', subheading: 'Made every morning', buttonText: 'Order' };
    expect(composeImagePrompt({ ...base, design: 'minimal', text }).prompt).not.toContain('Button:');
    const photo = composeImagePrompt({ ...base, design: 'photo', text }).prompt;
    expect(photo).not.toContain('Subheading:');
    expect(photo).not.toContain('Button:');
  });

  it('orders references as product photos, then logo, then style posts, and numbers them so', () => {
    const { prompt, references } = composeImagePrompt({
      ...base,
      design: 'designed',
      logoUrl: logo,
      product: product(2),
      styleImageUrls: ['https://img.example/post1.jpg'],
    });
    expect(references).toEqual(['https://img.example/p0.jpg', 'https://img.example/p1.jpg', logo, 'https://img.example/post1.jpg']);
    expect(prompt).toContain('Reference images 1 to 2 are photos of the real product');
    expect(prompt).toContain("Reference image 3 is the brand's logo");
    expect(prompt).toContain('Reference image 4 is an example of the look');
  });

  it('gives each of several options its own direction, keeping product and text', () => {
    const prompts = [0, 1, 2].map((index) => composeImagePrompt({ ...base, option: { index, of: 3 } }).prompt);
    expect(new Set(prompts).size).toBe(3);
    expect(prompts[0]).toContain('option 1 of 3');
    expect(prompts[0]).toContain('Follow the description closely');
    expect(prompts[1]).toContain('change the camera angle');
    expect(prompts[2]).toContain('Keep the message, the text to print and the logo the same');
  });

  it('adds no option note to a single image', () => {
    expect(composeImagePrompt({ ...base, option: { index: 0, of: 1 } }).prompt).not.toContain('option 1');
  });

  it('caps references so cost and confusion stay low', () => {
    const { references } = composeImagePrompt({
      ...base,
      logoUrl: logo,
      product: product(6),
      styleImageUrls: ['https://a.example/1.jpg', 'https://a.example/2.jpg', 'https://a.example/3.jpg'],
    });
    expect(references).toHaveLength(6);
  });

  it('gives designed posts a layout that changes with the seed and between options', () => {
    const layoutOf = (brief: Partial<ImageBrief>) =>
      composeImagePrompt({ ...base, design: 'designed', ...brief }).prompt.match(/Layout: [^\n]+/)?.[0];
    expect(layoutOf({ layoutSeed: 0 })).toBeDefined();
    expect(layoutOf({ layoutSeed: 0 })).not.toEqual(layoutOf({ layoutSeed: 1 }));
    expect(layoutOf({ layoutSeed: 0, option: { index: 1, of: 2 } })).toEqual(layoutOf({ layoutSeed: 1 }));
    expect(composeImagePrompt({ ...base, layoutSeed: 0 }).prompt).not.toContain('Layout:');
  });

  it('takes the look from style references but not their layout', () => {
    const { prompt } = composeImagePrompt({ ...base, styleImageUrls: ['https://img.example/post1.jpg'] });
    expect(prompt).toContain('Do not copy their layout');
  });

  it('asks for the product to be shot in the scene, not pasted in', () => {
    const { prompt } = composeImagePrompt({ ...base, product: product(1) });
    expect(prompt).toContain('Photograph it fresh inside the new scene');
    expect(prompt).toContain('Do not paste or cut out the reference photo');
  });

  it('never asks for “the product” when none is selected', () => {
    for (const layoutSeed of [0, 1, 2, 3, 4, 5, 6]) {
      for (const index of [0, 1, 2, 3]) {
        const { prompt } = composeImagePrompt({ ...base, design: 'designed', layoutSeed, option: { index, of: 4 } });
        expect(prompt).not.toMatch(/\bthe product\b/i);
        expect(prompt).toContain('No product or service is selected');
      }
    }
    expect(composeImagePrompt({ ...base, product: product(1) }).prompt).not.toContain('No product or service is selected');
  });

  it('names a product without photos but claims no reference image for it', () => {
    const { prompt } = composeImagePrompt({ ...base, product: product(0) });
    expect(prompt).toContain('Featured product: Kaju katli');
    expect(prompt).not.toContain('Reference image');
  });
});

describe('fonts and edits', () => {
  const base = {
    request: 'Make the background darker',
    aspectRatio: '1:1' as const,
    placement: 'a feed post',
    design: 'designed' as const,
    text: { headline: 'Fresh today', subheading: null, buttonText: null },
    logoUrl: null,
    brand: { name: 'Chai Point', facts: [], colours: [] },
    product: null,
    styleImageUrls: ['https://x.test/style.png'],
    learnedGuidance: [],
  };

  it('asks for the lettering the owner chose', () => {
    const { prompt } = composeImagePrompt({ ...base, fonts: { headline: 'handwritten', subheading: 'serif' } });
    expect(prompt).toContain('Headline: natural, readable handwritten lettering.');
    expect(prompt).toContain('Subheading: an elegant serif typeface.');
  });

  it('asks for a font the owner named, over the listed style', () => {
    const { prompt } = composeImagePrompt({ ...base, fonts: { headline: 'serif', subheading: null, headlineName: 'ABC Diatype' } });
    expect(prompt).toContain('matches the typeface "ABC Diatype"');
    expect(prompt).not.toContain('Headline: an elegant serif');
  });

  it('edits the source image and leaves style references out', () => {
    const { prompt, references } = composeImagePrompt({ ...base, editImageUrl: 'https://x.test/source.png' });
    expect(references).toEqual(['https://x.test/source.png']);
    expect(prompt).toContain('Make the background darker');
    expect(prompt).toContain('Keep everything the change does not mention');
  });
});
