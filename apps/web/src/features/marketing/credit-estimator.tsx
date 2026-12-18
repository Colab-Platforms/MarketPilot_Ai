'use client';

import { Progress } from '@marketpilot/ui';
import { CountControls } from './count-controls';
import { formatRupees } from './pricing-data';
import type { Estimate } from './use-estimate';

export function CreditEstimator({ estimate }: { estimate: Estimate }) {
  const { total, fit } = estimate;
  return (
    <div className="flex flex-col gap-6 rounded-2xl border border-line bg-surface p-4 md:p-8 lg:flex-row lg:items-center">
      <div className="flex flex-1 flex-col gap-2" aria-live="polite">
        <h3 className="font-display text-title font-extrabold md:text-display">Which plan fits my shop?</h3>
        <span className="font-display text-stat text-accent">{total.toLocaleString('en-IN')} credits</span>
        <Progress value={total} max={fit?.credits ?? total} label="Credits used by your plan" tone="highlight" className="h-2 bg-subtle" />
        <span className="text-body font-semibold">
          {fit
            ? `Fits ${fit.name}: ${total.toLocaleString('en-IN')} of ${fit.credits.toLocaleString('en-IN')} credits, ${fit.fromPrice ? 'from ' : ''}${formatRupees(fit.monthlyPrice)} a month`
            : 'That is a lot of content. Talk to us about Agency.'}
        </span>
      </div>
      <div className="flex flex-1 flex-col gap-2">
        <CountControls estimate={estimate} />
        <span className="text-caption text-ink-tertiary">
          Indicative launch pricing, GST included. Every action shows its credit cost before you confirm.
        </span>
      </div>
    </div>
  );
}
