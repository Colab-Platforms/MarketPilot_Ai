'use client';

import { Minus, Plus } from 'lucide-react';
import { Button, PillToggle } from '@marketpilot/ui';
import { creditActions } from './pricing-data';
import { MAX_PER_ACTION, type Estimate } from './use-estimate';

const stepOptions = [
  { value: '1', label: '1s', ariaLabel: 'Change counts by 1' },
  { value: '10', label: '10s', ariaLabel: 'Change counts by 10' },
] as const;

export function CountControls({ estimate }: { estimate: Estimate }) {
  const { counts, setCount, step, setStep } = estimate;
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-end gap-2 text-caption font-semibold text-ink-tertiary">
        Count in
        <PillToggle label="Count in" options={stepOptions} value={step === 10 ? '10' : '1'} onChange={(v) => setStep(Number(v))} />
      </div>
      {creditActions.map((action) => (
        <div key={action.id} className="flex items-center gap-2 rounded-lg bg-subtle px-3 py-2">
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-body font-semibold">{action.label}</span>
            <span className="text-caption text-ink-tertiary">{action.credits} credits each</span>
          </span>
          <Button
            variant="secondary"
            className="min-h-touch w-12 px-0"
            aria-label={`Fewer ${action.label.toLowerCase()}`}
            disabled={counts[action.id] === 0}
            onClick={() => setCount(action.id, counts[action.id] - step)}
          >
            <Minus className="size-5" strokeWidth={2} aria-hidden="true" />
          </Button>
          <input
            inputMode="numeric"
            aria-label={`${action.label} a month`}
            value={counts[action.id]}
            onFocus={(event) => event.target.select()}
            onChange={(event) => setCount(action.id, Number(event.target.value.replace(/\D/g, '')))}
            className="h-control w-12 rounded-md border border-line bg-surface text-center text-heading font-bold tabular-nums focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
          />
          <Button
            className="min-h-touch w-12 px-0"
            aria-label={`More ${action.label.toLowerCase()}`}
            disabled={counts[action.id] === MAX_PER_ACTION}
            onClick={() => setCount(action.id, counts[action.id] + step)}
          >
            <Plus className="size-5" strokeWidth={2} aria-hidden="true" />
          </Button>
        </div>
      ))}
    </div>
  );
}
