import { creditsForCost, quoteWithGst } from './pricing';

const base = { usdInr: 95, providerFeeMultiplier: 1.055, creditValueInr: 5 };

describe('quoteWithGst', () => {
  it('adds 18% GST to the Starter price', () => {
    expect(quoteWithGst(149_900, 18)).toEqual({ basePaise: 149_900, gstPaise: 26_982, totalPaise: 176_882, gstPercent: 18 });
  });
});

describe('creditsForCost', () => {
  it('turns a tiny chat cost into a barely visible charge', () => {
    expect(creditsForCost({ ...base, costUsd: 0.0034 })).toBeCloseTo(0.0681, 3);
  });

  it('charges one credit for about five rupees of cost', () => {
    const costUsd = 5 / (95 * 1.055);
    expect(creditsForCost({ ...base, costUsd })).toBeCloseTo(1, 5);
  });

  it('charges nothing for zero or unknown cost', () => {
    expect(creditsForCost({ ...base, costUsd: 0 })).toBe(0);
  });

  it('follows the rate when the rupee moves', () => {
    const cheap = creditsForCost({ ...base, costUsd: 0.05 });
    const dear = creditsForCost({ ...base, costUsd: 0.05, usdInr: 105 });
    expect(dear).toBeGreaterThan(cheap);
  });
});
