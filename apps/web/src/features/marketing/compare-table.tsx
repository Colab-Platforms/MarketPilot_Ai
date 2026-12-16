'use client';

import { Fragment, useState } from 'react';
import { Check } from 'lucide-react';
import { comparison } from './content/pricing-page';
import { formatRupees, plans } from './pricing-data';
import { Container, focusRing } from './section';

function Cell({ value }: { value: string | boolean }) {
  if (typeof value === 'string') return value;
  return value ? (
    <>
      <Check className="mx-auto size-4 text-success" strokeWidth={2.4} aria-hidden="true" />
      <span className="sr-only">Included</span>
    </>
  ) : (
    <>
      <span aria-hidden="true">–</span>
      <span className="sr-only">Not included</span>
    </>
  );
}

export function CompareTable() {
  const [differencesOnly, setDifferencesOnly] = useState(false);
  const groups = comparison
    .map((g) => ({ ...g, rows: g.rows.filter((r) => !differencesOnly || new Set(r.values).size > 1) }))
    .filter((g) => g.rows.length > 0);

  return (
    <section id="compare" aria-labelledby="compare-title" className="scroll-mt-4 bg-surface py-16 md:py-24">
      <Container className="flex flex-col gap-8">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex max-w-prose flex-col gap-3">
            <h2 id="compare-title" className="font-display text-section">
              Compare plans
            </h2>
            <p className="text-lead text-ink-secondary">
              Every plan makes you a week of posts, every week, and waits for your yes. Bigger plans add brands, channels and automation.
            </p>
          </div>
          <label className="flex min-h-touch items-center gap-2 text-body font-semibold">
            <input
              type="checkbox"
              checked={differencesOnly}
              onChange={(event) => setDifferencesOnly(event.target.checked)}
              className={`size-5 accent-[var(--accent-solid)] ${focusRing}`}
            />
            Show only differences
          </label>
        </div>
        <div tabIndex={0} role="region" aria-labelledby="compare-title" className={`overflow-x-auto rounded-xl border border-line ${focusRing}`}>
          <table className="w-full min-w-table border-collapse text-body">
            <thead className="bg-subtle">
              <tr>
                <th scope="col" className="px-4 py-3 text-left font-semibold">
                  Feature
                </th>
                {plans.map((plan) => (
                  <th key={plan.name} scope="col" className="px-2 py-3 text-center">
                    <span className="block font-display text-heading font-bold">{plan.name}</span>
                    <span className="block text-caption text-ink-tertiary">
                      {plan.fromPrice ? 'from ' : ''}
                      {formatRupees(plan.monthlyPrice)}/mo
                    </span>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {groups.map((g) => (
                <Fragment key={g.group}>
                  <tr className="border-t border-line">
                    <th colSpan={plans.length + 1} scope="colgroup" className="px-4 py-2 text-left text-caption font-bold uppercase tracking-widest text-ink-tertiary">
                      {g.group}
                    </th>
                  </tr>
                  {g.rows.map((row) => (
                    <tr key={row.feature} className="border-t border-line">
                      <th scope="row" className="px-4 py-3 text-left font-normal">
                        {row.feature}
                      </th>
                      {row.values.map((value, index) => (
                        <td key={plans[index]?.name ?? index} className="px-2 py-3 text-center">
                          <Cell value={value} />
                        </td>
                      ))}
                    </tr>
                  ))}
                </Fragment>
              ))}
            </tbody>
          </table>
        </div>
      </Container>
    </section>
  );
}
