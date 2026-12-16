import Link from 'next/link';
import { Check } from 'lucide-react';
import { Button, cn } from '@marketpilot/ui';
import { YEARLY_MONTHS_CHARGED, formatRupees, plans, type Plan } from './pricing-data';

export type Billing = 'monthly' | 'yearly';

function PlanCard({ plan, billing, fits }: { plan: Plan; billing: Billing; fits: boolean }) {
  const yearly = billing === 'yearly';
  const price = yearly ? plan.monthlyPrice * YEARLY_MONTHS_CHARGED : plan.monthlyPrice;
  return (
    <div
      id={`plan-${plan.name.toLowerCase()}`}
      className={cn(
        'flex scroll-mt-4 flex-col gap-4 rounded-2xl bg-surface px-6 py-6',
        plan.recommended ? 'border-2 border-highlight ring-8 ring-highlight-subtle' : 'border border-line',
      )}
    >
      <div className="flex min-h-control-sm flex-wrap items-center gap-2">
        {plan.recommended ? (
          <span className="rounded-full bg-highlight px-3 py-1 text-caption font-bold text-highlight-on">Recommended</span>
        ) : null}
        {fits ? <span className="rounded-full border border-accent px-3 py-1 text-caption font-bold text-accent">Fits your shop</span> : null}
      </div>
      <h3 className="font-display text-title font-bold">{plan.name}</h3>
      <p className="m-0 flex flex-wrap items-baseline gap-1">
        {plan.fromPrice ? <span className="text-body font-semibold">from</span> : null}
        <span className="font-display text-stat">{formatRupees(price)}</span>
        <span className="text-body text-ink-tertiary">{yearly ? '/yr' : '/mo'}</span>
      </p>
      <span className="text-body text-ink-secondary">{plan.allowance}</span>
      <ul className="m-0 flex flex-1 list-none flex-col gap-2 p-0">
        {plan.features.map((feature) => (
          <li key={feature} className="flex gap-3 text-body">
            <Check className="mt-0.5 size-4 shrink-0" strokeWidth={2.2} aria-hidden="true" />
            {feature}
          </li>
        ))}
      </ul>
      <Button asChild size="lg" variant={plan.recommended ? 'primary' : 'secondary'} className="rounded-lg font-bold">
        <Link href={plan.fromPrice ? '/contact' : '/register'}>
          {plan.cta}
          <span className="sr-only"> about {plan.name}</span>
        </Link>
      </Button>
    </div>
  );
}

export function PlanCards({ billing, fitName }: { billing: Billing; fitName?: string }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
      {plans.map((plan) => (
        <PlanCard key={plan.name} plan={plan} billing={billing} fits={plan.name === fitName} />
      ))}
    </div>
  );
}
