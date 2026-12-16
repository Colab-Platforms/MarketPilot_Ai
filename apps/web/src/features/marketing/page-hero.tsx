import type { ReactNode } from 'react';
import { Container } from './section';

interface PageHeroProps {
  eyebrow: string;
  title: ReactNode;
  description: string;
  children?: ReactNode;
}

export function PageHero({ eyebrow, title, description, children }: PageHeroProps) {
  return (
    <section aria-labelledby="page-title" className="mk-hero-backdrop pb-12 pt-6">
      <Container className="flex flex-col items-center gap-5 text-center">
        <span className="rounded-full bg-highlight-subtle px-3 py-1 text-caption font-bold text-highlight-text">{eyebrow}</span>
        <h1 id="page-title" className="max-w-content text-balance font-display text-section">
          {title}
        </h1>
        <p className="max-w-prose text-lead text-ink-secondary">{description}</p>
        {children}
      </Container>
    </section>
  );
}
