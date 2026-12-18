import { Minus, Plus } from 'lucide-react';
import { RichText } from './rich-text';
import { focusRing } from './section';

export interface Question {
  q: string;
  a: string;
}

export function FaqList({ questions, openFirst = false }: { questions: readonly Question[]; openFirst?: boolean }) {
  return (
    <div className="border-t border-line">
      {questions.map(({ q, a }, index) => (
        <details key={q} open={openFirst && index === 0} className="group border-b border-line">
          <summary
            className={`flex min-h-touch cursor-pointer list-none items-center justify-between gap-4 rounded-sm py-4 text-lead font-semibold [&::-webkit-details-marker]:hidden ${focusRing}`}
          >
            {q}
            <span
              aria-hidden="true"
              className="flex size-8 shrink-0 items-center justify-center rounded-full bg-subtle group-open:bg-highlight group-open:text-highlight-on"
            >
              <Plus className="size-5 group-open:hidden" strokeWidth={2} />
              <Minus className="hidden size-5 group-open:block" strokeWidth={2} />
            </span>
          </summary>
          <p className="pb-6 text-lead text-ink-secondary md:pr-12">
            <RichText text={a} />
          </p>
        </details>
      ))}
    </div>
  );
}
