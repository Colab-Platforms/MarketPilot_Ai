import { verifyCompetitorProfile } from './competitor-profile';

const pages = [
  { url: 'https://x.in/', pageType: 'home', title: 'X', description: null, structured: '', text: 'Fuel your best. Whey for everyone.' },
];

describe('verifyCompetitorProfile', () => {
  it('keeps a slogan the website contains', () => {
    const result = verifyCompetitorProfile({ tagline: 'Fuel your best', about: ' ', tone: ['Bold', 'Bold'], audience: '' }, pages);
    expect(result).toEqual({ tagline: 'Fuel your best', about: null, tone: ['Bold'], audience: null });
  });

  it('drops a slogan the model made up', () => {
    expect(verifyCompetitorProfile({ tagline: 'Strength redefined', about: '', tone: [], audience: '' }, pages).tagline).toBeNull();
  });
});
