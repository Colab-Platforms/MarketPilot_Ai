import { z } from 'zod';

// The language content is written in (captions, reel text, ideas). It is not the interface
// language. Hinglish is its own choice: Hindi words in Latin script, as owners type on Instagram.
export const CONTENT_LANGUAGES = [
  { value: 'english', label: 'English' },
  { value: 'hindi', label: 'Hindi' },
  { value: 'hinglish', label: 'Hinglish' },
] as const;
export const contentLanguageSchema = z.enum(['english', 'hindi', 'hinglish']);
export type ContentLanguage = z.infer<typeof contentLanguageSchema>;

// Brand.languages stores ISO codes; Hinglish has none of its own, so it is stored as hi-Latn.
export function contentLanguageFromCode(code: string | null | undefined): ContentLanguage {
  const normal = (code ?? '').toLowerCase();
  if (normal === 'hi-latn' || normal === 'hinglish') return 'hinglish';
  if (normal === 'hi' || normal === 'hindi') return 'hindi';
  return 'english';
}
