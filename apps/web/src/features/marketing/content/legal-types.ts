// A paragraph is a string; an array is a bullet list. "[[key|label]]" links to another page.
export type LegalBlock = string | string[];

export interface LegalSection {
  id: string;
  heading: string;
  body: LegalBlock[];
}

export interface LegalDocument {
  eyebrow: string;
  title: string;
  description: string;
  sections: LegalSection[];
}
