import { buildSignals } from './idea-signals';

describe('buildSignals', () => {
  it('lists upcoming occasions with how far away they are', () => {
    const signals = buildSignals({ today: '2026-12-20', trends: [], competitors: [] });
    const christmas = signals.find((s) => s.id === 'occasion-christmas-2026');
    expect(christmas).toMatchObject({ type: 'occasion' });
    expect(christmas?.text).toContain('in 5 days');
  });

  it('does not list occasions more than two weeks away', () => {
    const signals = buildSignals({ today: '2026-12-01', trends: [], competitors: [] });
    expect(signals.some((s) => s.id === 'occasion-christmas-2026')).toBe(false);
  });

  it('crosses the year end', () => {
    const signals = buildSignals({ today: '2026-12-28', trends: [], competitors: [] });
    expect(signals.map((s) => s.id)).toEqual(expect.arrayContaining(['occasion-new-years-eve-2026', 'occasion-new-year-2027']));
  });

  it('adds the season, salary week, trends and competitors with our own ids', () => {
    const signals = buildSignals({
      today: '2026-12-03',
      trends: [{ name: 'Unboxing', kind: 'format', detail: 'Short unboxing clips' }],
      competitors: [{ id: 'c1', name: 'Haldiram', positioning: 'Big brand', priceRange: null, offerings: ['Sweets'] }],
    });
    const ids = signals.map((s) => s.id);
    expect(ids).toEqual(expect.arrayContaining(['season-winter', 'season-wedding-season', 'season-pay-week', 'trend-1', 'competitor-c1']));
  });
});
