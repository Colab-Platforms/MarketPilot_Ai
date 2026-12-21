'use client';

import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { cn } from '@marketpilot/ui';
import { AppPreview } from './app-preview';
import { Container, Marker, SectionIntro, focusRing } from './section';

const steps = [
  {
    name: 'Plan',
    yours: false,
    screen: 'plan',
    path: 'calendar',
    body: 'It reads your website and Instagram, learns your products, prices and tone, and plans each week around festivals and your busy days.',
  },
  {
    name: 'Create',
    yours: false,
    screen: 'create',
    path: 'create',
    body: 'Fresh post ideas every morning, turned into multilanguage images, captions and short reels in your voice, made from your own products.',
  },
  {
    name: 'Approve',
    yours: true,
    screen: 'approve',
    path: '',
    body: 'Each post waits for you, with a note on why it was made. Approve, edit or skip it from your computer or phone.',
  },
  {
    name: 'Publish',
    yours: false,
    screen: 'publish',
    path: 'calendar',
    body: 'Approved posts go live on Instagram and Facebook when your customers are most likely to be online. You can change the day or time until then.',
  },
  {
    name: 'Learn',
    yours: false,
    screen: 'learn',
    path: 'library',
    body: 'See how every post did in plain numbers, from people reached to saves. Tap "Make more like this" and your next plan builds on what worked.',
  },
] as const;

const AUTO_ADVANCE_MS = 4200;

export function HowItWorks() {
  const [active, setActive] = useState(0);
  const tabs = useRef<(HTMLButtonElement | null)[]>([]);
  const [auto, setAuto] = useState(true);
  const step = steps[active] ?? steps[0];

  useEffect(() => {
    if (!auto || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setActive((current) => (current + 1) % steps.length), AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [auto]);

  function onKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    const moves: Record<string, number> = { ArrowRight: 1, ArrowLeft: -1, Home: -active, End: steps.length - 1 - active };
    const move = moves[event.key];
    if (move === undefined) return;
    event.preventDefault();
    const next = (active + move + steps.length) % steps.length;
    setActive(next);
    tabs.current[next]?.focus();
  }


  return (
    <section
      id="how"
      onPointerDown={() => setAuto(false)}
      onFocusCapture={() => setAuto(false)} aria-labelledby="how-title" className="scroll-mt-4 bg-canvas py-16 md:py-24">
      <Container className="flex flex-col gap-8">
        <SectionIntro
          titleId="how-title"
          title={
            <>
              Five steps a week. <Marker>You do one.</Marker>
            </>
          }
          description="One workspace for your whole social media loop, on your computer or phone. Check in once a day, or once a week."
        />

        <div
          role="tablist"
          aria-label="Steps"
          onKeyDown={onKeyDown}
          className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 lg:mx-0 lg:grid lg:grid-cols-5 lg:px-0"
        >
          {steps.map((s, i) => {
            const selected = i === active;
            return (
              <button
                key={s.name}
                ref={(node) => {
                  tabs.current[i] = node;
                }}
                id={`step-tab-${i}`}
                type="button"
                role="tab"
                aria-selected={selected}
                aria-controls="step-panel"
                tabIndex={selected ? 0 : -1}
                onClick={() => setActive(i)}
                className={cn(
                  'flex min-h-touch shrink-0 items-center gap-3 rounded-lg border px-4 py-3 text-left transition-colors duration-base ease-standard',
                  selected ? 'border-line bg-surface text-ink' : 'border-transparent text-ink-secondary hover:text-ink',
                  focusRing,
                )}
              >
                <span
                  className={cn(
                    'flex size-8 shrink-0 items-center justify-center rounded-md font-display text-body font-extrabold',
                    selected ? 'bg-highlight text-highlight-on' : s.yours ? 'text-ink ring-2 ring-inset ring-highlight' : 'bg-subtle',
                  )}
                >
                  {i + 1}
                </span>
                <span className="font-display text-title font-bold">{s.name}</span>
                {s.yours ? <span className="text-label font-semibold text-accent">· you</span> : null}
              </button>
            );
          })}
        </div>

        <div id="step-panel" role="tabpanel" aria-labelledby={`step-tab-${active}`} className="flex flex-col gap-6">
          <p className="flex flex-col items-start gap-2 text-lead text-ink-secondary md:flex-row md:items-center md:gap-3">
            <span className="shrink-0 rounded-full bg-subtle px-3 py-1 text-caption font-bold">
              {step.yours ? 'You do this' : 'MarketPilot does this'}
            </span>
            {step.body}
          </p>
          <figure className="m-0">
            <div aria-hidden="true" className="mx-auto max-w-form md:max-w-none">
              <AppPreview screen={step.screen} url={`marketing.colabplatforms.ai/${step.path}`} />
            </div>
            <figcaption className="sr-only">Sample {step.name.toLowerCase()} screen for an example business.</figcaption>
          </figure>
        </div>
      </Container>
    </section>
  );
}
