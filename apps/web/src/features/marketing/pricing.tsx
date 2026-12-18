'use client';

import { useState } from 'react';
import { BillingToggle } from './billing-toggle';
import { CreditEstimator } from './credit-estimator';
import { PlanCards, type Billing } from './plan-cards';
import { Container, SectionIntro } from './section';
import { useEstimate } from './use-estimate';

export function Pricing() {
  const [billing, setBilling] = useState<Billing>('monthly');
  const estimate = useEstimate({ image: 20, reel: 6, shoot: 2 });
  return (
    <section id="pricing" aria-labelledby="pricing-title" className="scroll-mt-4 bg-canvas py-16 md:py-24">
      <Container className="flex flex-col gap-8">
        <SectionIntro
          titleId="pricing-title"
          title={
            <>
              In rupees, with UPI. <span className="whitespace-nowrap">No surprises.</span>
            </>
          }
          aside={<BillingToggle value={billing} onChange={setBilling} />}
        />
        <PlanCards billing={billing} fitName={estimate.fit?.name} />
        <CreditEstimator estimate={estimate} />
      </Container>
    </section>
  );
}
