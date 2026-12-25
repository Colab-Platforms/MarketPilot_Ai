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
  // Shown instead of the shared “Last updated” date.
  effective?: string;
  // Numbered contact section that closes the document and names who handles complaints.
  contact?: { heading: string; role: string };
  sections: LegalSection[];
}
