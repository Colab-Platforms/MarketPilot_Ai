import Link from 'next/link';
import { copyLinks } from './nav';
import { focusRing } from './section';

export function RichText({ text }: { text: string }) {
  return text.split(/(\[\[[^\]]+\]\])/).map((part, index) => {
    const match = /^\[\[([^|\]]+)\|?([^\]]*)\]\]$/.exec(part);
    if (!match) return part;
    const [, key = '', label] = match;
    const href = copyLinks[key];
    if (!href) return label || key;
    return (
      <Link key={index} href={href} className={`rounded-sm font-semibold text-ink underline underline-offset-4 ${focusRing}`}>
        {label || key}
      </Link>
    );
  });
}
