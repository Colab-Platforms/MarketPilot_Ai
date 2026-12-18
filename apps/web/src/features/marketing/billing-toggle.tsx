'use client';

import { PillToggle } from '@marketpilot/ui';
import type { Billing } from './plan-cards';

const options = [
  { value: 'monthly', label: 'Monthly' },
  {
    value: 'yearly',
    ariaLabel: 'Yearly, 2 months free',
    label: (
      <>
        Yearly
        <span className="rounded-full bg-highlight-subtle px-2 py-0.5 text-caption font-bold text-highlight-text">2 months free</span>
      </>
    ),
  },
] as const;

export function BillingToggle({ value, onChange }: { value: Billing; onChange: (value: Billing) => void }) {
  return <PillToggle label="Billing period" options={options} value={value} onChange={onChange} />;
}
