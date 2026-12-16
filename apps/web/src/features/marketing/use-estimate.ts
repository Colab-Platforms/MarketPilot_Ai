'use client';

import { useState } from 'react';
import { creditActions, plans, type CreditActionId } from './pricing-data';

export const MAX_PER_ACTION = 200;

type Counts = Record<CreditActionId, number>;

// The plan that covers both the month's credits and the brands; undefined when none does.
export function useEstimate(initial: Counts) {
  const [counts, setCounts] = useState(initial);
  const [brands, setBrands] = useState(1);
  const [step, setStep] = useState(1);
  const total = creditActions.reduce((sum, a) => sum + counts[a.id] * a.credits, 0);
  const fit = plans.find((p) => p.credits >= total && p.brands >= brands);

  function setCount(id: CreditActionId, value: number) {
    setCounts((prev) => ({ ...prev, [id]: Math.min(MAX_PER_ACTION, Math.max(0, Math.floor(value) || 0)) }));
  }

  function reset() {
    setCounts(initial);
    setBrands(1);
  }

  return { counts, setCount, brands, setBrands, step, setStep, total, fit, reset };
}

export type Estimate = ReturnType<typeof useEstimate>;
