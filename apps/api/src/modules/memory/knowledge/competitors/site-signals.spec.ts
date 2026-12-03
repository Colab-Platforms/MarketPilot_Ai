import { brandColors, marketplacesIn } from './site-signals';

describe('competitor site signals', () => {
  it('lists each marketplace the site links to once, and nothing that only looks like one', () => {
    const links = ['https://www.amazon.in/stores/x', 'https://amazon.in/other', 'https://notamazon.in.example.com/'];
    expect(marketplacesIn(links)).toEqual([{ name: 'Amazon', url: 'https://www.amazon.in/stores/x' }]);
  });

  it('puts the theme colour first and ignores greys', () => {
    const html = '<meta name="theme-color" content="#4f7a3a"><style>a{color:#c2410c}b{color:#ffffff}</style>';
    expect(brandColors(html)).toEqual(['#4F7A3A', '#C2410C']);
  });
});
