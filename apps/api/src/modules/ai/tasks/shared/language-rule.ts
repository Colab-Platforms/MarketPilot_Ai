import type { ContentLanguage } from '@marketpilot/contracts';

const LANGUAGES: Record<ContentLanguage, string> = {
  english: 'English',
  hindi: 'Hindi in Devanagari script',
  hinglish: 'Hinglish: Hindi words in Latin script mixed with English, the way Indians type on Instagram',
};

export const languageName = (language: ContentLanguage) => LANGUAGES[language];

// Prompts stay in English; only the text the audience reads changes language.
// Names of the brand and its products, and hashtags' meaning, stay as the owner wrote them.
export const contentLanguageRule = (language: ContentLanguage) =>
  `Write the text the audience will read in ${LANGUAGES[language]}. Keep brand and product names exactly as given.`;
