'use client';

import { useState } from 'react';
import Link from 'next/link';
import { Button, PillToggle } from '@marketpilot/ui';
import { bandPrimary, bandSecondary } from './band-actions';
import { BillingToggle } from './billing-toggle';
import { CountControls } from './count-controls';
import { PlanCards, type Billing } from './plan-cards';
import { formatRupees } from './pricing-data';
import { Container } from './section';
import { useEstimate, type Estimate } from './use-estimate';

const brandOptions = [
  { value: '1', label: '1', ariaLabel: '1 brand' },
  { value: '3', label: '2–3', ariaLabel: '2 to 3 brands' },
  { value: '10', label: '4–10', ariaLabel: '4 to 10 brands' },
  { value: '25', label: '11+', ariaLabel: '11 or more brands' },
] as const;

function Result({ estimate }: { estimate: Estimate }) {
  const { total, brands, fit, reset } = estimate;
  return (
    <div aria-live="polite" className="flex flex-col gap-3 rounded-xl bg-band p-6 text-tile-white lg:w-1/3">
      <span className="text-label font-semibold">You’d use about</span>
      <span className="font-display text-stat">{total.toLocaleString('en-IN')} credits</span>
      <b className="text-heading">{fit ? `${fit.name} fits your month` : 'Talk to us about a bigger plan'}</b>
      {fit ? (
        <span className="text-body">
          {total.toLocaleString('en-IN')} credits and {brands === 1 ? '1 brand' : `up to ${brands} brands`}. {fit.name} gives you{' '}
          {fit.credits.toLocaleString('en-IN')} credits for {fit.fromPrice ? 'from ' : ''}
          {formatRupees(fit.monthlyPrice)} a month.
        </span>
      ) : null}
      <div className="flex flex-wrap gap-2">
        <Button asChild className={bandPrimary}>
          {fit && !fit.fromPrice ? <Link href="/register">Start with {fit.name}</Link> : <Link href="/contact">Talk to us</Link>}
        </Button>
        <Button className={bandSecondary} onClick={reset}>
          Reset
        </Button>
      </div>
    </div>
  );
}

export function PricingPlanner() {
  const [billing, setBilling] = useState<Billing>('monthly');
  const estimate = useEstimate({ image: 12, reel: 4, shoot: 1 });
  return (
    <section id="plans" aria-label="Plans" className="scroll-mt-4 pb-16">
      <Container className="flex flex-col gap-8">
        <div className="flex justify-center">
          <BillingToggle value={billing} onChange={setBilling} />
        </div>
        <div id="estimate" className="flex scroll-mt-4 flex-col gap-6 rounded-2xl border border-line bg-surface p-4 md:p-6 lg:flex-row">
          <div className="flex min-w-0 flex-1 flex-col gap-4">
            <div>
              <h2 className="font-display text-title font-extrabold">Estimate your month</h2>
              <p className="text-body text-ink-secondary">Roughly how much do you make each month? The plans below update as you change it.</p>
            </div>
            <CountControls estimate={estimate} />
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-body font-semibold">Brands you manage</span>
              <PillToggle
                label="Brands you manage"
                options={brandOptions}
                value={String(estimate.brands) as (typeof brandOptions)[number]['value']}
                onChange={(value) => estimate.setBrands(Number(value))}
              />
            </div>
          </div>
          <Result estimate={estimate} />
        </div>
        <PlanCards billing={billing} fitName={estimate.fit?.name} />
        <p className="text-center text-label text-ink-tertiary">
          Indicative launch pricing, GST included · GST invoice on every bill · Change or cancel from Settings · Pay by UPI, card or net banking
        </p>
      </Container>
    </section>
  );
}
