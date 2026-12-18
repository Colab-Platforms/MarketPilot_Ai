import Link from 'next/link';
import { Send } from 'lucide-react';
import { Button } from '@marketpilot/ui';
import { bandPrimary, bandSecondary } from './band-actions';
import { Container } from './section';

interface ClosingBandProps {
  title: string;
  body: string;
  primary: { href: string; label: string };
  secondary: { href: string; label: string };
}

export function ClosingBand({ title, body, primary, secondary }: ClosingBandProps) {
  return (
    <section aria-labelledby="closing-title" className="relative overflow-hidden bg-band py-16 text-tile-white">
      <Send aria-hidden="true" className="absolute -right-12 top-0 hidden size-ring scale-[3] opacity-10 md:block" strokeWidth={1} />
      <Container className="relative flex flex-col items-start gap-5">
        <h2 id="closing-title" className="max-w-content text-balance font-display text-section">
          {title}
        </h2>
        <p className="max-w-prose text-lead-lg">{body}</p>
        <div className="flex w-full flex-col gap-3 md:w-auto md:flex-row">
          <Button asChild size="xl" className={bandPrimary}>
            <Link href={primary.href}>{primary.label}</Link>
          </Button>
          <Button asChild size="xl" className={bandSecondary}>
            <Link href={secondary.href}>{secondary.label}</Link>
          </Button>
        </div>
      </Container>
    </section>
  );
}
