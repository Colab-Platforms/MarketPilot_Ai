'use client';

import { useState } from 'react';
import { ChevronRight } from 'lucide-react';
import { cn } from '@marketpilot/ui';
import { beliefs } from './content/about';
import { focusRing } from './section';

export function Beliefs() {
  const [active, setActive] = useState(0);
  const belief = beliefs[active];
  return (
    <div className="flex flex-col gap-4 lg:flex-row">
      <div className="flex flex-col gap-2 lg:w-1/3">
        {beliefs.map((item, index) => (
          <button
            key={item.title}
            type="button"
            aria-pressed={index === active}
            onClick={() => setActive(index)}
            className={cn(
              'flex min-h-touch items-center gap-3 rounded-lg border px-4 py-3 text-left font-display text-heading font-bold',
              index === active ? 'border-line-strong bg-subtle' : 'border-line',
              focusRing,
            )}
          >
            <span className="text-ink-tertiary">0{index + 1}</span>
            <span className="flex-1">{item.title}</span>
            <ChevronRight className="size-4" aria-hidden="true" />
          </button>
        ))}
      </div>
      {belief ? (
        <div aria-live="polite" className="flex min-w-0 flex-1 flex-col gap-3 rounded-2xl bg-band p-6 text-tile-white md:p-8">
          <h3 className="font-display text-display font-extrabold">{belief.title}</h3>
          <p className="text-lead-lg font-semibold">{belief.summary}</p>
          <p className="text-lead">{belief.body}</p>
        </div>
      ) : null}
    </div>
  );
}
