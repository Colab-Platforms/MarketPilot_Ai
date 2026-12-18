import type { ReactNode } from 'react';
import { cn } from '@marketpilot/ui';
import { FaqList, type Question } from './faq-list';
import { Container } from './section';

interface FaqSectionProps {
  id: string;
  title: string;
  intro?: ReactNode;
  questions: readonly Question[];
  className?: string;
}

// Heading on the left, questions on the right; stacked on phones.
export function FaqSection({ id, title, intro, questions, className }: FaqSectionProps) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={cn('scroll-mt-4 py-16 md:py-24', className)}>
      <Container className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-16">
        <div className="flex flex-col gap-4 lg:w-1/3 lg:shrink-0">
          <h2 id={`${id}-title`} className="text-balance font-display text-section">
            {title}
          </h2>
          {intro}
        </div>
        <div className="min-w-0 flex-1">
          <FaqList questions={questions} openFirst />
        </div>
      </Container>
    </section>
  );
}
