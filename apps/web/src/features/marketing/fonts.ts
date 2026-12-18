import localFont from 'next/font/local';

// The Google Fonts files and their SIL Open Font Licenses are bundled with the app.
const displayFace = localFont({
  src: './fonts/BricolageGrotesque.woff2',
  weight: '500 800',
  variable: '--font-display-face',
  display: 'swap',
});

const bodyFace = localFont({
  src: './fonts/NotoSans.woff2',
  weight: '400 700',
  variable: '--font-marketing-sans',
  display: 'swap',
});

const devanagariFace = localFont({
  src: './fonts/NotoSansDevanagari.woff2',
  weight: '400 700',
  variable: '--font-devanagari-face',
  display: 'swap',
});

// Sign-in and setup use Anek Latin for headings (approved onboarding design) on the same body face.
const entryDisplayFace = localFont({
  src: './fonts/AnekLatin.woff2',
  weight: '400 700',
  variable: '--font-display-face',
  display: 'swap',
});

// Pair either set with data-surface="marketing" on the same element (see tokens.css).
export const marketingFontVariables = `${displayFace.variable} ${bodyFace.variable} ${devanagariFace.variable}`;
export const entryFontVariables = `${entryDisplayFace.variable} ${bodyFace.variable} ${devanagariFace.variable}`;
