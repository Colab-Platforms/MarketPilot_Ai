import { bestMatch, namedImages } from './product-images';

describe('competitor product images', () => {
  const candidates = [
    { label: 'MuscleBlaze High Protein Oats 2 kg & Peanut Butter 1 kg Combo', url: 'combo' },
    { label: 'MuscleBlaze High Protein Oats, 1 kg Dark Chocolate', url: 'single' },
  ];

  it('prefers the single product over a combo', () => {
    expect(bestMatch('MuscleBlaze High Protein Oats', candidates)).toBe('single');
  });

  it('gives no picture rather than the wrong one', () => {
    expect(bestMatch('MuscleBlaze Omega 3 Fish Oil', candidates)).toBeNull();
    expect(bestMatch('Oats', candidates)).toBeNull();
  });

  it('reads named images past generic ones, skipping icons and placeholders', () => {
    const html =
      '<img src="/a.svg" alt="icon"><img src="data:image/gif;base64,x" data-src="/oats.png" alt="High Protein Oats">';
    expect(namedImages(html, 'https://x.in/')).toEqual([{ label: 'High Protein Oats', url: 'https://x.in/oats.png' }]);
  });
});
